import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PolicyAcceptance, PolicyAcceptanceDocument } from './schemas/policy-acceptance.schema';
import { FlightBooking, FlightBookingDocument } from '../flight-bookings/schemas/flight-booking.schema';
import { BOOKING_POLICIES, BOOKING_TYPES, BookingType } from './config/policies';

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(PolicyAcceptance.name)
    private readonly acceptances: Model<PolicyAcceptanceDocument>,
    @InjectModel(FlightBooking.name)
    private readonly flightBookings: Model<FlightBookingDocument>,
  ) {}

  private parseType(type: string): BookingType {
    if (!(BOOKING_TYPES as readonly string[]).includes(type)) {
      throw new NotFoundException(`Unknown booking type: ${type}`);
    }
    return type as BookingType;
  }

  private parseId(id: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid booking id');
    }
    return new Types.ObjectId(id);
  }

  // The booking must exist and belong to the user. Hotel bookings are not built yet.
  private async assertOwnedBooking(
    bookingType: BookingType,
    bId: Types.ObjectId,
    uId: Types.ObjectId,
  ): Promise<void> {
    if (bookingType === 'flight') {
      const exists = await this.flightBookings.exists({ _id: bId, userId: uId });
      if (!exists) {
        throw new NotFoundException('Booking not found');
      }
      return;
    }
    // TODO: verify hotel bookings once they exist.
  }

  async getPolicies(type: string, bookingId: string, userId: string) {
    const bookingType = this.parseType(type);
    const bId = this.parseId(bookingId);
    const uId = new Types.ObjectId(userId);
    await this.assertOwnedBooking(bookingType, bId, uId);

    const accepted = await this.acceptances
      .find({ userId: uId, bookingType, bookingId: bId })
      .lean();

    const acceptedKeys = new Set(accepted.map((a) => `${a.policyId}:${a.policyVersion}`));
    return BOOKING_POLICIES[bookingType].map((p) => ({
      ...p,
      accepted: acceptedKeys.has(`${p.id}:${p.version}`),
    }));
  }

  async acceptPolicies(type: string, bookingId: string, userId: string) {
    const bookingType = this.parseType(type);
    const bId = this.parseId(bookingId);
    const uId = new Types.ObjectId(userId);
    const acceptedAt = new Date();
    await this.assertOwnedBooking(bookingType, bId, uId);

    await this.acceptances.bulkWrite(
      BOOKING_POLICIES[bookingType].map((p) => ({
        updateOne: {
          filter: { userId: uId, bookingType, bookingId: bId, policyId: p.id, policyVersion: p.version },
          update: { $setOnInsert: { acceptedAt } },
          upsert: true,
        },
      })),
    );

    return {
      bookingType,
      bookingId,
      acceptedAt,
      policies: BOOKING_POLICIES[bookingType].map((p) => ({ id: p.id, version: p.version })),
    };
  }
}