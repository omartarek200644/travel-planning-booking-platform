import {
  ConflictException,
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

const HOLD_MINUTES = 10;
const EXPIRY_CHECK_MS = 60_000;

@Injectable()
export class FlightBookingsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FlightBookingsService.name);
  private expiryTimer?: NodeJS.Timeout;

  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<FlightDocument>,
    @InjectModel(FlightBooking.name) private readonly bookings: Model<FlightBookingDocument>,
  ) {}

  onModuleInit() {
    this.expiryTimer = setInterval(() => {
      this.releaseExpiredHolds().catch((err) => this.logger.error('Expiry job failed', err));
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
