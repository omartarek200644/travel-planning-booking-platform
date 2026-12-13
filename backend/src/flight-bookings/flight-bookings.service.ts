import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Flight, FlightDocument } from '../flights/schemas/flight.schema';
import { FlightBooking, FlightBookingDocument } from './schemas/flight-booking.schema';
import { CreateHoldDto } from './dto/create-hold.dto';
import { priceBooking } from './booking-pricing';
import { PaymentsService } from '../payments/payments.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { BOOKING_POLICIES } from '../bookings/config/policies';
import { PolicyAcceptance, PolicyAcceptanceDocument } from '../bookings/schemas/policy-acceptance.schema';
import { buildETicketPdf } from './eticket';
import { groupBookings } from './booking-list';
import { quoteCancellation } from './cancellation';
import { assertTransition, BookingStatus } from '../bookings/booking-status';

const HOLD_MINUTES = 10;
const EXPIRY_CHECK_MS = 60_000;
const CURRENCY = 'egp'; // PAY-04: single platform currency
@Injectable()
export class FlightBookingsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FlightBookingsService.name);
  private expiryTimer?: NodeJS.Timeout;

  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<FlightDocument>,
    @InjectModel(FlightBooking.name) private readonly bookings: Model<FlightBookingDocument>,
    @InjectModel(PolicyAcceptance.name)
    private readonly acceptances: Model<PolicyAcceptanceDocument>,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    this.expiryTimer = setInterval(() => {
      this.releaseExpiredHolds().catch((err) => this.logger.error('Expiry job failed', err));
      this.completeFinishedBookings().catch((err) =>
        this.logger.error('Completion job failed', err),
      );
    }, EXPIRY_CHECK_MS);
  }

  onModuleDestroy() {
    clearInterval(this.expiryTimer);
  }

  // FLT-21: booking summary, nothing is saved or held.
  async summary(dto: CreateHoldDto) {
    const flightId = new Types.ObjectId(dto.flightId);
    const rules = await this.loadRules(flightId, dto.cabinClass);

    if (rules.available < dto.seats) {
      throw new ConflictException('Not enough seats available in this cabin');
    }

    const price = priceBooking(rules, dto.passengers, dto.seats);
    return {
      flightId: dto.flightId,
      cabinClass: dto.cabinClass,
      seats: dto.seats,
      passengers: dto.passengers,
      ...price,
    };
  }

  // FLT-19 + FLT-22: take the seats and create a Pending Payment booking.
  async createHold(userId: string, dto: CreateHoldDto) {
    const flightId = new Types.ObjectId(dto.flightId);
    const rules = await this.loadRules(flightId, dto.cabinClass);
    const price = priceBooking(rules, dto.passengers, dto.seats);

    // ACC-15: flights of a deactivated airline cannot be booked.
    const flightRecord = await this.flights
      .findById(flightId, { airlineId: 1 })
      .populate('airlineId', 'isActive')
      .lean();
    const airline = (flightRecord as any)?.airlineId;
    if (airline && airline.isActive === false) {
      throw new ConflictException('This airline is not accepting bookings right now');
    }

    // Atomic: take the seats only if this cabin still has enough left.
    const result = await this.flights.updateOne(
      {
        _id: flightId,
        cabins: { $elemMatch: { cabinClass: dto.cabinClass, available: { $gte: dto.seats } } },
      },
      { $inc: { 'cabins.$.available': -dto.seats } },
    );
    if (result.modifiedCount === 0) {
      throw new ConflictException('Not enough seats available in this cabin');
    }

    try {
      return await this.bookings.create({
        userId: new Types.ObjectId(userId),
        flightId,
        cabinClass: dto.cabinClass,
        seats: dto.seats,
        passengers: dto.passengers.map((p) => ({ ...p, dateOfBirth: new Date(p.dateOfBirth) })),
        baggageFee: price.baggageFee,
        totalPrice: price.total,
        status: 'PENDING_PAYMENT',
        expiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
      });
    } catch (err) {
      // The booking wasn't saved, so give the seats back.
      await this.restoreSeats(flightId, dto.cabinClass, dto.seats);
      throw err;
    }
  }

  // FLT-25: the user's bookings, grouped into upcoming, past and cancelled.
  async listForUser(userId: string) {
    const bookings = await this.bookings
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean();

    const flightIds = [...new Set(bookings.map((b) => String(b.flightId)))];
    const flights = await this.flights
      .find({ _id: { $in: flightIds } }, { flightNumber: 1, departureAt: 1 })
      .lean();
    const flightById = new Map(flights.map((f) => [String(f._id), f]));

    const rows = bookings.map((b) => {
      const flight = flightById.get(String(b.flightId));
      return {
        bookingId: b._id,
        reference: b.reference ?? null,
        status: b.status,
        flightNumber: flight?.flightNumber ?? 'Unknown',
        departureAt: flight?.departureAt ?? null,
        refundAmount: b.refundAmount ?? 0,
        refundStatus: b.refundStatus ?? null,
        cabinClass: b.cabinClass,
        seats: b.seats,
        totalPrice: b.totalPrice,
      };
    });

    return groupBookings(rows, new Date());
  }

  // PAY-01: start (or resume) payment for one of the user's pending bookings.
  async startPayment(userId: string, bookingId: string) {
    const booking = await this.findOwnedBooking(userId, bookingId);
    if (booking.status !== 'PENDING_PAYMENT' || booking.expiresAt <= new Date()) {
      throw new ConflictException('This booking is no longer awaiting payment');
    }

    // PAY-02: payment is blocked until every flight policy is accepted for this booking.
    await this.assertPoliciesAccepted(booking._id, userId);

    // Retry: reuse the existing PaymentIntent if Stripe still considers it open.
    if (booking.paymentIntentId) {
      const existing = await this.payments.retrieveIntent(booking.paymentIntentId);
      if (existing.status !== 'canceled' && existing.status !== 'succeeded') {
        return {
          bookingId,
          paymentIntentId: existing.id,
          clientSecret: existing.client_secret,
          amount: existing.amount,
          currency: existing.currency,
        };
      }
    }

    const intent = await this.payments.createPaymentIntent(
      Math.round(booking.totalPrice * 100),
      CURRENCY,
    );
    await this.bookings.updateOne({ _id: booking._id }, { $set: { paymentIntentId: intent.id } });

    return {
      bookingId,
      paymentIntentId: intent.id,
      clientSecret: intent.client_secret,
      amount: intent.amount,
      currency: intent.currency,
    };
  }

  // FLT-25: full booking details for the owner, in any status.
  async getDetails(userId: string, bookingId: string) {
    const booking = await this.findOwnedBooking(userId, bookingId);
    const flight = await this.flights.findById(booking.flightId).lean();
    return {
      bookingId: String(booking._id),
      reference: booking.reference ?? null,
      status: booking.status,
      flightNumber: flight?.flightNumber ?? 'Unknown',
      departureTime: flight?.departureTime ?? null,
      arrivalTime: flight?.arrivalTime ?? null,
      cabinClass: booking.cabinClass,
      seats: booking.seats,
      passengers: booking.passengers,
      baggageFee: booking.baggageFee,
      totalPrice: booking.totalPrice,
      confirmedAt: booking.confirmedAt ?? null,
      cancelledAt: booking.cancelledAt ?? null,
      refundPercent: booking.refundPercent ?? null,
      refundAmount: booking.refundAmount ?? null,
      refundStatus: booking.refundStatus ?? null,
    };
  }

  // FLT-23: confirmation details, only for the booking owner.
  async getConfirmation(userId: string, bookingId: string) {
    const booking = await this.findOwnedBooking(userId, bookingId);
    this.assertConfirmed(booking.status);
    return {
      reference: booking.reference,
      status: booking.status,
      confirmedAt: booking.confirmedAt,
      flightId: booking.flightId,
      cabinClass: booking.cabinClass,
      seats: booking.seats,
      passengers: booking.passengers,
      baggageFee: booking.baggageFee,
      totalPrice: booking.totalPrice,
    };
  }

  // FLT-23: downloadable e-ticket PDF for a confirmed booking.
  async getETicket(userId: string, bookingId: string): Promise<Buffer> {
    const booking = await this.findOwnedBooking(userId, bookingId);
    this.assertConfirmed(booking.status);

    const flight = await this.flights.findById(booking.flightId).lean();
    return buildETicketPdf({
      reference: booking.reference ?? '',
      flightNumber: flight?.flightNumber ?? 'Unknown',
      cabinClass: booking.cabinClass,
      seats: booking.seats,
      totalPrice: booking.totalPrice,
      passengers: booking.passengers.map((p) => ({
        fullName: p.fullName,
        passportNumber: p.passportNumber,
      })),
    });
  }

  // FLT-26: show the refund amount before the user confirms the cancellation.
  async cancelPreview(userId: string, bookingId: string) {
    const booking = await this.findOwnedBooking(userId, bookingId);
    const quote = await this.buildCancelQuote(booking);
    return {
      bookingId,
      reference: booking.reference,
      totalPrice: booking.totalPrice,
      ...quote,
    };
  }

  // FLT-26 + PAY-03: cancel a confirmed booking, return its seats and request the refund.
  async cancelBooking(userId: string, bookingId: string, confirmRefund: boolean) {
    if (!confirmRefund) {
      throw new BadRequestException('Confirm the refund amount before cancelling');
    }

    const booking = await this.findOwnedBooking(userId, bookingId);
    const quote = await this.buildCancelQuote(booking);

    // GEN-11: only CONFIRMED -> CANCELLED is allowed here.
    assertTransition(booking.status as BookingStatus, 'CANCELLED');

    // Atomic: only one request can move the booking from CONFIRMED to CANCELLED.
    const update: Record<string, unknown> = {
      status: 'CANCELLED',
      cancelledAt: new Date(),
      refundPercent: quote.refundPercent,
      refundAmount: quote.refundAmount,
    };
    if (quote.refundAmount > 0) {
      update.refundStatus = 'PENDING';
    }

    const cancelled = await this.bookings
      .findOneAndUpdate({ _id: booking._id, status: 'CONFIRMED' }, { $set: update }, { new: true })
      .exec();
    if (!cancelled) {
      throw new ConflictException('This booking is no longer confirmed');
    }

    await this.restoreSeats(booking.flightId, booking.cabinClass, booking.seats);

    if (quote.refundAmount > 0 && booking.paymentIntentId) {
      await this.issueRefund(booking._id, booking.paymentIntentId, quote.refundAmount);
    }

    await this.notifyCancelled(cancelled);

    const final = await this.bookings.findById(booking._id).lean();
    return {
      bookingId,
      status: final?.status,
      refundPercent: final?.refundPercent ?? 0,
      refundAmount: final?.refundAmount ?? 0,
      refundStatus: final?.refundStatus ?? null,
      refundId: final?.refundId ?? null,
    };
  }

  // GEN-11: a confirmed booking becomes Completed once its flight has departed.
  async completeFinishedBookings(): Promise<number> {
    assertTransition('CONFIRMED', 'COMPLETED');

    const departed = await this.flights
      .find({ departureAt: { $lt: new Date() } }, { _id: 1 })
      .lean();
    if (departed.length === 0) return 0;

    const result = await this.bookings.updateMany(
      { flightId: { $in: departed.map((f) => f._id) }, status: 'CONFIRMED' },
      { $set: { status: 'COMPLETED' } },
    );
    return result.modifiedCount;
  }

  // FLT-26: tell the user their booking was cancelled. A failure here must not undo the cancel.
  private async notifyCancelled(booking: FlightBookingDocument): Promise<void> {
    try {
      await this.notifications.create({
        userId: booking.userId,
        type: NotificationType.BOOKING_CANCELLED,
        title: 'Booking cancelled',
        message: `Your booking ${booking.reference ?? booking._id.toString()} has been cancelled.`,
        data: { bookingId: booking._id.toString() },
      });
    } catch (err) {
      this.logger.warn(`Could not create cancel notification for booking ${booking._id.toString()}`);
    }
  }

  // Shared by the preview and the cancel: checks the status, departure and tiers.
  private async buildCancelQuote(booking: FlightBookingDocument) {
    if (booking.status !== 'CONFIRMED') {
      throw new ConflictException('Only confirmed bookings can be cancelled');
    }

    const flight = await this.flights
      .findById(booking.flightId, { departureAt: 1, cancellationTiers: 1 })
      .lean();

    const quote = quoteCancellation({
      tiers: flight?.cancellationTiers ?? [],
      departureAt: flight?.departureAt ?? null,
      totalPrice: booking.totalPrice,
      now: new Date(),
    });

    if (!quote.cancellable) {
      throw new ConflictException(
        'This flight has already departed or has no departure time, so it cannot be cancelled',
      );
    }
    return quote;
  }

  // PAY-03: hand the refund to PaymentsService, which records the status and notifies the user.
  private async issueRefund(
    bookingId: Types.ObjectId,
    paymentIntentId: string,
    refundAmount: number,
  ): Promise<void> {
    await this.payments.refundBooking(bookingId, paymentIntentId, refundAmount);
  }

  // PAY-02: every required flight policy must be accepted for this booking and user.
  private async assertPoliciesAccepted(bookingId: Types.ObjectId, userId: string): Promise<void> {
    const accepted = await this.acceptances
      .find({ userId: new Types.ObjectId(userId), bookingType: 'flight', bookingId })
      .lean();

    const acceptedKeys = new Set(accepted.map((a) => `${a.policyId}:${a.policyVersion}`));
    const missing = BOOKING_POLICIES.flight
      .filter((p) => !acceptedKeys.has(`${p.id}:${p.version}`))
      .map((p) => p.id);

    if (missing.length > 0) {
      throw new ForbiddenException(
        `Accept the booking policies before paying. Missing: ${missing.join(', ')}`,
      );
    }
  }

  private async findOwnedBooking(userId: string, bookingId: string) {
    if (!Types.ObjectId.isValid(bookingId)) {
      throw new NotFoundException('Booking not found');
    }
    const booking = await this.bookings.findById(bookingId).exec();
    if (!booking || booking.userId.toString() !== userId) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }

  private assertConfirmed(status: string): void {
    if (status !== 'CONFIRMED' && status !== 'COMPLETED') {
      throw new ConflictException('This booking is not confirmed');
    }
  }

  async releaseExpiredHolds(): Promise<number> {
    let released = 0;
    for (;;) {
      // Claim one expired booking at a time, so two workers can't release it twice.
      const booking = await this.bookings.findOneAndUpdate(
        { status: 'PENDING_PAYMENT', expiresAt: { $lt: new Date() } },
        { $set: { status: 'EXPIRED' } },
        { new: false },
      );
      if (!booking) break;
      await this.restoreSeats(booking.flightId, booking.cabinClass, booking.seats);
      if (booking.paymentIntentId) {
        await this.payments.cancelIntent(booking.paymentIntentId);
      }
      released++;
    }
    return released;
  }

  private async loadRules(flightId: Types.ObjectId, cabinClass: string) {
    const flight = await this.flights
      .findOne(
        { _id: flightId, cabins: { $elemMatch: { cabinClass } } },
        { extraBagPrice: 1, maxExtraBagsPerPassenger: 1, 'cabins.$': 1 },
      )
      .lean();
    if (!flight) {
      throw new NotFoundException('Flight or cabin not found');
    }
    const cabin = flight.cabins[0];
    return {
      cabinPrice: cabin.price,
      maxBagWeightKg: cabin.maxBagWeightKg,
      extraBagPrice: flight.extraBagPrice,
      maxExtraBags: flight.maxExtraBagsPerPassenger,
      available: cabin.available,
    };
  }

  private restoreSeats(flightId: Types.ObjectId, cabinClass: string, seats: number) {
    return this.flights.updateOne(
      { _id: flightId, cabins: { $elemMatch: { cabinClass } } },
      { $inc: { 'cabins.$.available': seats } },
    );
  }
}