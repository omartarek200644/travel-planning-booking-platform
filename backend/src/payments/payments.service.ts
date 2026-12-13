import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import Stripe from 'stripe';
import { FlightBooking } from '../flight-bookings/schemas/flight-booking.schema';
import { makeBookingReference } from '../flight-bookings/booking-reference';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { assertTransition } from '../bookings/booking-status';
import { HotelBooking } from '../hotels/schemas/hotel-booking.schema';

// Same hold length as the room hold in the hotel search (see hotels.service.ts).
// HTL-18: the hotel hold lasts 10 minutes.
const HOTEL_HOLD_MINUTES = 10;
const HOTEL_CURRENCY = 'egp';
const HOTEL_SWEEP_INTERVAL_MS = 60_000;

@Injectable()
export class PaymentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;
  private hotelSweepTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly config: ConfigService,
    @InjectModel(FlightBooking.name) private readonly bookingModel: Model<FlightBooking>,
    @InjectModel(HotelBooking.name) private readonly hotelBookingModel: Model<HotelBooking>,
    private readonly notifications: NotificationsService,
  ) {
    this.stripe = new Stripe(this.config.getOrThrow<string>('STRIPE_SECRET_KEY'));
    this.webhookSecret = this.config.getOrThrow<string>('STRIPE_WEBHOOK_SECRET');
  }

  onModuleInit() {
    // Hotel holds that were never paid are cancelled, so they stop showing as "Pending".
    this.hotelSweepTimer = setInterval(() => {
      this.expireUnpaidHotelBookings().catch((err) =>
        this.logger.error('Hotel hold sweep failed', err as Error),
      );
    }, HOTEL_SWEEP_INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.hotelSweepTimer) clearInterval(this.hotelSweepTimer);
  }

  // Cancels pending hotel bookings whose hold window has passed and that were not paid.
  async expireUnpaidHotelBookings(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - HOTEL_HOLD_MINUTES * 60_000);
    const filter = { status: 'pending', paymentStatus: { $ne: 'paid' }, createdAt: { $lt: cutoff } };

    const stale = await this.hotelBookingModel.find(filter, { paymentIntentId: 1 }).lean().exec();
    if (stale.length === 0) return 0;

    const result = await this.hotelBookingModel
      .updateMany({ _id: { $in: stale.map((b) => b._id) }, status: 'pending' }, { $set: { status: 'cancelled' } })
      .exec();

    // Cancel the abandoned PaymentIntents so Stripe shows them as canceled, not incomplete.
    for (const booking of stale) {
      if (booking.paymentIntentId) {
        await this.cancelIntent(booking.paymentIntentId);
      }
    }

    if (result.modifiedCount > 0) {
      this.logger.log(`Released ${result.modifiedCount} unpaid hotel hold(s)`);
    }
    return result.modifiedCount;
  }

  // Starts (or resumes) payment for a pending hotel booking owned by the user.
  async payForHotelBooking(userId: string, bookingId: string) {
    if (!Types.ObjectId.isValid(bookingId)) {
      throw new NotFoundException('Booking not found');
    }

    const booking = await this.hotelBookingModel
      .findOne({ _id: bookingId, userId: new Types.ObjectId(userId) })
      .exec();

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status === 'confirmed') {
      throw new BadRequestException('This booking is already paid');
    }

    if (booking.status !== 'pending') {
      throw new BadRequestException('This booking is cancelled');
    }

    const createdAt = (booking as unknown as { createdAt: Date }).createdAt;
    if (createdAt.getTime() < Date.now() - HOTEL_HOLD_MINUTES * 60_000) {
      throw new BadRequestException('Your room hold expired. Please book again.');
    }

    // Reuse the open PaymentIntent on retry, so the customer isn't charged twice.
    if (booking.paymentIntentId) {
      const existing = await this.retrieveIntent(booking.paymentIntentId);
      if (existing.status !== 'canceled' && existing.status !== 'succeeded') {
        return {
          bookingId: String(booking._id),
          paymentIntentId: existing.id,
          clientSecret: existing.client_secret,
          amount: existing.amount,
          currency: existing.currency,
        };
      }
    }

    // Same key for the same booking: concurrent requests (e.g. a double-mounted form)
    // get the same PaymentIntent back instead of creating duplicates.
    const intent = await this.createPaymentIntent(
      Math.round(booking.totalPrice * 100),
      HOTEL_CURRENCY,
      `hotel-pi-${booking._id.toString()}`,
    );

    await this.hotelBookingModel
      .updateOne(
        { _id: booking._id },
        {
          $set: {
            paymentIntentId: intent.id,
            paymentStatus: 'pending',
            currency: HOTEL_CURRENCY,
          },
        },
      )
      .exec();

    return {
      bookingId: String(booking._id),
      paymentIntentId: intent.id,
      clientSecret: intent.client_secret,
      amount: intent.amount,
      currency: intent.currency,
    };
  }

  createPaymentIntent(
    amountCents: number,
    currency: string,
    idempotencyKey?: string,
  ): Promise<Stripe.PaymentIntent> {
    return this.stripe.paymentIntents.create(
      {
        amount: amountCents,
        currency,
        automatic_payment_methods: { enabled: true },
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    );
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
  createRefund(
    paymentIntentId: string,
    amountCents: number,
    idempotencyKey: string,
    metadata?: Record<string, string>,
  ): Promise<Stripe.Refund> {
    return this.stripe.refunds.create(
      { payment_intent: paymentIntentId, amount: amountCents, metadata },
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
      const intent = event.data.object as Stripe.PaymentIntent;
      // A payment belongs to either a hotel booking or a flight booking.
      const isHotelPayment = await this.confirmHotelBooking(intent);
      if (!isHotelPayment) {
        await this.confirmBooking(intent);
      }
    } else if (event.type === 'refund.created' || event.type === 'refund.updated') {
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

  // Returns false when the PaymentIntent belongs to no hotel booking.
  private async confirmHotelBooking(intent: Stripe.PaymentIntent): Promise<boolean> {
    const booking = await this.hotelBookingModel
      .findOne({ paymentIntentId: intent.id })
      .exec();

    if (!booking) return false;

    // Repeated webhook deliveries do nothing the second time.
    if (booking.status === 'confirmed') return true;

    if (booking.status === 'pending') {
      const cutoff = new Date(Date.now() - HOTEL_HOLD_MINUTES * 60_000);
      const updated = await this.hotelBookingModel
        .findOneAndUpdate(
          { _id: booking._id, status: 'pending', createdAt: { $gte: cutoff } },
          { $set: { status: 'confirmed', paymentStatus: 'paid', paidAt: new Date() } },
          { new: true },
        )
        .exec();

      if (updated) {
        try {
          await this.notifications.create({
            userId: updated.userId,
            type: NotificationType.BOOKING_CONFIRMED,
            title: 'Hotel booking confirmed',
            message: `Your hotel booking ${updated.bookingReference} is confirmed.`,
            data: { bookingId: String(updated._id), reference: updated.bookingReference },
          });
        } catch (err) {
          this.logger.error(`Could not create notification for hotel booking ${booking._id}`, err);
        }
        return true;
      }
    }

    // Another delivery of this same webhook may have confirmed the booking a moment ago
    // (duplicate deliveries race). A confirmed booking must never be refunded.
    const current = await this.hotelBookingModel.findById(booking._id).lean().exec();
    if (current?.status === 'confirmed') {
      return true;
    }

    // The hold expired or the booking was cancelled before the payment finished: refund it.
    await this.refundHotelBooking(booking._id, intent.id, booking.totalPrice);
    return true;
  }

  private async refundHotelBooking(
    bookingId: Types.ObjectId,
    paymentIntentId: string,
    amount: number,
  ): Promise<void> {
    this.logger.warn(`Hotel booking ${bookingId.toString()} was paid after its hold ended. Refunding.`);
    try {
      const refund = await this.createRefund(
        paymentIntentId,
        Math.round(amount * 100),
        `hotel-refund-${bookingId.toString()}`,
        { source: 'backend-hotel-late-payment', hotelBookingId: bookingId.toString() },
      );
      await this.hotelBookingModel
        .updateOne(
          { _id: bookingId },
          {
            $set: {
              refundId: refund.id,
              refundAmount: amount,
              refundStatus: refund.status === 'succeeded' ? 'REFUNDED' : 'PENDING',
              paymentStatus: 'refunded',
            },
          },
        )
        .exec();
    } catch (err) {
      this.logger.error(`Hotel refund failed for booking ${bookingId.toString()}`, err as Error);
      await this.hotelBookingModel
        .updateOne({ _id: bookingId }, { $set: { refundStatus: 'FAILED' } })
        .exec();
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

    if (await this.syncHotelRefund(refund, refundStatus)) {
      return;
    }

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

  // Keeps a hotel booking in step with its Stripe refund. Returns false when the refund
  // belongs to a flight booking instead.
  private async syncHotelRefund(refund: Stripe.Refund, refundStatus: 'REFUNDED' | 'FAILED'): Promise<boolean> {
    const intentId =
      typeof refund.payment_intent === 'string' ? refund.payment_intent : refund.payment_intent?.id;

    const booking = await this.hotelBookingModel
      .findOne({ $or: [{ refundId: refund.id }, ...(intentId ? [{ paymentIntentId: intentId }] : [])] })
      .exec();
    if (!booking) return false;

    const source = refund.metadata?.source ?? 'stripe-dashboard-or-other';
    this.logger.warn(
      `Refund ${refund.id} (${refundStatus}) for hotel booking ${booking.bookingReference} came from: ${source}`,
    );

    const set: Record<string, unknown> = {
      refundId: refund.id,
      refundStatus,
      refundAmount: refund.amount / 100,
    };
    if (refundStatus === 'REFUNDED') {
      // A refunded payment must never leave the booking looking confirmed.
      set.status = 'cancelled';
      set.paymentStatus = 'refunded';
    }

    const updated = await this.hotelBookingModel
      .findOneAndUpdate({ _id: booking._id, refundStatus: { $ne: refundStatus } }, { $set: set }, { new: true })
      .exec();

    if (updated && refundStatus === 'REFUNDED') {
      try {
        await this.notifications.create({
          userId: updated.userId,
          type: NotificationType.REFUND_ISSUED,
          title: 'Refund processed',
          message: `A refund of ${refund.amount / 100} EGP has been issued for hotel booking ${updated.bookingReference}.`,
          data: { bookingId: String(updated._id), refundId: refund.id, amount: refund.amount / 100 },
        });
      } catch (err) {
        this.logger.error(`Could not create refund notification for hotel booking ${updated._id}`, err);
      }
    }
    return true;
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