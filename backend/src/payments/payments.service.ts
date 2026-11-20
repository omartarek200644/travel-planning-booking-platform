import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import Stripe from 'stripe';
import { FlightBooking } from '../flight-bookings/schemas/flight-booking.schema';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;

  constructor(
    private readonly config: ConfigService,
    @InjectModel(FlightBooking.name) private readonly bookingModel: Model<FlightBooking>,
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
    }
    return { received: true, type: event.type };
  }

  // Atomic: only a booking that is still pending and not expired gets confirmed.
  // Repeated webhook deliveries do nothing the second time.
  private async confirmBooking(intent: Stripe.PaymentIntent): Promise<void> {
    const result = await this.bookingModel
      .updateOne(
        { paymentIntentId: intent.id, status: 'PENDING_PAYMENT', expiresAt: { $gt: new Date() } },
        { $set: { status: 'CONFIRMED' } },
      )
      .exec();

    if (result.modifiedCount === 0) {
      // Paid after the hold expired (or already processed). Needs a refund (PAY-03).
      this.logger.error(`Payment ${intent.id} succeeded but no pending booking was confirmed`);
    }
  }
}
