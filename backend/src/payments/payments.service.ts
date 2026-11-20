import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import Stripe from 'stripe';
import { FlightBooking } from '../flight-bookings/schemas/flight-booking.schema';
import { makeBookingReference } from '../flight-bookings/booking-reference';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { assertTransition } from '../bookings/booking-status';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;

  constructor(
    private readonly config: ConfigService,
    @InjectModel(FlightBooking.name) private readonly bookingModel: Model<FlightBooking>,
    private readonly notifications: NotificationsService,
  ) {
    this.stripe = new Stripe(this.config.getOrThrow<string>('STRIPE_SECRET_KEY'));
    this.webhookSecret = this.config.getOrThrow<string>('STRIPE_WEBHOOK_SECRET');
  }

  createPaymentIntent(amountCents: number, currency: string): Promise<Stripe.PaymentIntent> {
    return this.stripe.paymentIntents.create({
      amount: amountCents,
      currency,
      automatic_payment_methods: { enabled: true },
    });
  }

  retrieveIntent(id: string): Promise<Stripe.PaymentIntent> {
    return this.stripe.paymentIntents.retrieve(id);
  }

  async cancelIntent(id: string): Promise<void> {
    try {
      await this.stripe.paymentIntents.cancel(id);
    } catch {
      this.logger.warn(`Could not cancel PaymentIntent ${id} (already finished or missing)`);
    }
  }

  // FLT-26 / PAY-03: refund part or all of a paid PaymentIntent.
  // The idempotency key stops a retried request from refunding twice.
  createRefund(paymentIntentId: string, amountCents: number, idempotencyKey: string): Promise<Stripe.Refund> {
    return this.stripe.refunds.create(
      { payment_intent: paymentIntentId, amount: amountCents },
      { idempotencyKey },
    );
  }

  // PAY-03: refund a cancelled booking, record the result, and notify the user once it succeeds.
  // The filter stops a second update (for example, from the webhook) from notifying again.
  async refundBooking(bookingId: Types.ObjectId, paymentIntentId: string, refundAmount: number): Promise<void> {
    try {
      const refund = await this.createRefund(
        paymentIntentId,
        Math.round(refundAmount * 100),
        `refund-${bookingId.toString()}`,
      );
      const refundStatus =
        refund.status === 'succeeded'
          ? 'REFUNDED'
          : refund.status === 'failed' || refund.status === 'canceled'
            ? 'FAILED'
            : 'PENDING';

      const booking = await this.bookingModel
        .findOneAndUpdate(
          { _id: bookingId, refundStatus: { $ne: refundStatus } },
          { $set: { refundId: refund.id, refundStatus, refundAmount } },
          { new: true },
        )
        .exec();

      if (booking && refundStatus === 'REFUNDED') {
        await this.notifyRefund(booking);
      }
    } catch (err) {
      this.logger.error(`Refund failed for booking ${bookingId.toString()}`, err as Error);
      await this.bookingModel.updateOne({ _id: bookingId }, { $set: { refundStatus: 'FAILED' } });
    }
  }

  async handleWebhook(rawBody: Buffer | undefined, signature: string) {
    if (!rawBody || !signature) {
      throw new BadRequestException('Missing body or signature');
    }
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    } catch {
      throw new BadRequestException('Invalid signature');
    }

    if (event.type === 'payment_intent.succeeded') {
      await this.confirmBooking(event.data.object as Stripe.PaymentIntent);
    } else if (event.type === 'refund.updated') {
      await this.syncRefund(event.data.object as Stripe.Refund);
    }
    return { received: true, type: event.type };
  }

  // Atomic: only a booking that is still pending and not expired gets confirmed.
  // Repeated webhook deliveries do nothing the second time.
  // FLT-23: the same update sets the booking reference and confirmation time.
  private async confirmBooking(intent: Stripe.PaymentIntent): Promise<void> {
    // GEN-11: only PENDING_PAYMENT -> CONFIRMED is allowed here.
    assertTransition('PENDING_PAYMENT', 'CONFIRMED');

    const booking = await this.bookingModel
      .findOneAndUpdate(
        { paymentIntentId: intent.id, status: 'PENDING_PAYMENT', expiresAt: { $gt: new Date() } },
        {
          $set: {
            status: 'CONFIRMED',
            confirmedAt: new Date(),
            reference: makeBookingReference(),
          },
        },
        { new: true },
      )
      .exec();

    if (!booking) {
      // The hold expired before the payment finished. Refund it so the customer isn't charged.
      await this.refundExpired(intent.id);
      return;
    }

    // In-app notification. A failure here must not fail the webhook.
    try {
      await this.notifications.create({
        userId: booking.userId,
        type: NotificationType.BOOKING_CONFIRMED,
        title: 'Booking confirmed',
        message: `Your flight booking ${booking.reference} is confirmed.`,
        data: { bookingId: booking._id.toString(), reference: booking.reference },
      });
    } catch (err) {
      this.logger.error(`Could not create notification for booking ${booking._id}`, err);
    }
  }

  // Payment arrived after the hold expired: refund the full amount and keep the booking Expired.
  // The refund key is per booking, so a repeated webhook doesn't refund twice.
  private async refundExpired(paymentIntentId: string): Promise<void> {
    const expired = await this.bookingModel
      .findOne({ paymentIntentId, status: 'EXPIRED' })
      .lean();

    if (!expired) {
      this.logger.error(`Payment ${paymentIntentId} succeeded but no matching booking was found`);
      return;
    }

    this.logger.warn(
      `Payment ${paymentIntentId} arrived after the hold expired. Refunding booking ${expired._id.toString()}`,
    );
    await this.bookingModel.updateOne(
      { _id: expired._id },
      { $set: { refundPercent: 100, refundAmount: expired.totalPrice } },
    );
    await this.refundBooking(expired._id, paymentIntentId, expired.totalPrice);
  }

  // PAY-03: Stripe reports the refund result. Update the booking's refund status.
  private async syncRefund(refund: Stripe.Refund): Promise<void> {
    if (refund.status !== 'succeeded' && refund.status !== 'failed' && refund.status !== 'canceled') {
      return; // still pending, nothing to record yet
    }
    const refundStatus = refund.status === 'succeeded' ? 'REFUNDED' : 'FAILED';

    const booking = await this.bookingModel
      .findOneAndUpdate(
        { refundId: refund.id, refundStatus: { $ne: refundStatus } },
        { $set: { refundStatus } },
        { new: true },
      )
      .exec();

    if (booking && refundStatus === 'REFUNDED') {
      await this.notifyRefund(booking);
    }
  }

  // Sends the "Refund processed" notification. A failure here must not break the refund.
  private async notifyRefund(booking: {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    reference?: string;
    refundAmount?: number;
    refundId?: string;
  }): Promise<void> {
    try {
      await this.notifications.create({
        userId: booking.userId,
        type: NotificationType.REFUND_ISSUED,
        title: 'Refund processed',
        message: `A refund of ${booking.refundAmount} has been issued for booking ${booking.reference ?? booking._id.toString()}.`,
        data: { bookingId: booking._id.toString(), refundId: booking.refundId, amount: booking.refundAmount },
      });
    } catch (err) {
      this.logger.error(`Could not create refund notification for booking ${booking._id}`, err);
    }
  }
}