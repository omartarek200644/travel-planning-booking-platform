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
import { SeatHold, SeatHoldDocument } from './schemas/seat-hold.schema';
import { CreateHoldDto } from './dto/create-hold.dto';

const HOLD_MINUTES = 15;
const EXPIRY_CHECK_MS = 60_000;

@Injectable()
export class FlightBookingsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FlightBookingsService.name);
  private expiryTimer?: NodeJS.Timeout;

  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<FlightDocument>,
    @InjectModel(SeatHold.name) private readonly holds: Model<SeatHoldDocument>,
  ) {}

  onModuleInit() {
    this.expiryTimer = setInterval(() => {
      this.releaseExpiredHolds().catch((err) => this.logger.error('Expiry job failed', err));
    }, EXPIRY_CHECK_MS);
  }

  onModuleDestroy() {
    clearInterval(this.expiryTimer);
  }

  async createHold(userId: string, dto: CreateHoldDto) {
    const flightId = new Types.ObjectId(dto.flightId);

    // Atomic: decrement only if this cabin still has enough seats.
    const result = await this.flights.updateOne(
      {
        _id: flightId,
        cabins: { $elemMatch: { cabinClass: dto.cabinClass, available: { $gte: dto.seats } } },
      },
      { $inc: { 'cabins.$.available': -dto.seats } },
    );

    if (result.modifiedCount === 0) {
      const exists = await this.flights.exists({ _id: flightId });
      if (!exists) throw new NotFoundException('Flight not found');
      throw new ConflictException('Not enough seats available in this cabin');
    }

    try {
      return await this.holds.create({
        userId: new Types.ObjectId(userId),
        flightId,
        cabinClass: dto.cabinClass,
        seats: dto.seats,
        status: 'held',
        expiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
      });
    } catch (err) {
      // The hold wasn't recorded, so give the seats back.
      await this.restoreSeats(flightId, dto.cabinClass, dto.seats);
      throw err;
    }
  }

  async releaseExpiredHolds(): Promise<number> {
    let released = 0;
    for (;;) {
      // Claim one expired hold at a time, so two workers can't release the same hold twice.
      const hold = await this.holds.findOneAndUpdate(
        { status: 'held', expiresAt: { $lt: new Date() } },
        { $set: { status: 'expired' } },
        { new: false },
      );
      if (!hold) break;
      await this.restoreSeats(hold.flightId, hold.cabinClass, hold.seats);
      released++;
    }
    return released;
  }

  private restoreSeats(flightId: Types.ObjectId, cabinClass: string, seats: number) {
    return this.flights.updateOne(
      { _id: flightId, cabins: { $elemMatch: { cabinClass } } },
      { $inc: { 'cabins.$.available': seats } },
    );
  }
}
