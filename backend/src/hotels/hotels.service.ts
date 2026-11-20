
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';

import {
  CreateHotelDto,
  CreateRoomDto,
  CreateHotelBookingDto,
  CreateHotelReviewDto,
  SearchHotelsDto,
  UpdateHotelDto,
  UpdateHotelPoliciesDto,
  UpdateRoomDto,
} from './dto/hotel.dto';

import { Hotel, HotelDocument } from './schemas/hotel.schema';
import { Room, RoomDocument } from './schemas/room.schema';
import {
  RoomAvailability,
  RoomAvailabilityDocument,
} from './schemas/room-availability.schema';
import {
  HotelBooking,
  HotelBookingDocument,
} from './schemas/hotel-booking.schema';
import { HotelReview, HotelReviewDocument } from './schemas/hotel-review.schema';

@Injectable()
export class HotelsService {
  constructor(
    @InjectModel(Hotel.name)
    private readonly hotelModel: Model<HotelDocument>,

    @InjectModel(Room.name)
    private readonly roomModel: Model<RoomDocument>,

    @InjectModel(RoomAvailability.name)
    private readonly availabilityModel: Model<RoomAvailabilityDocument>,

    @InjectModel(HotelBooking.name)
    private readonly hotelBookingModel: Model<HotelBookingDocument>,

    @InjectModel(HotelReview.name)
    private readonly hotelReviewModel: Model<HotelReviewDocument>,
  ) {}

  private async getOwnedHotel(
    hotelId: string,
    userId: string,
  ): Promise<HotelDocument> {
    const hotel = await this.hotelModel.findById(hotelId);

    if (!hotel) {
      throw new NotFoundException('Hotel not found');
    }

    if (hotel.moderatorId.toString() !== userId) {
      throw new ForbiddenException(
        'You can only manage your assigned hotel',
      );
    }

    return hotel;
  }

  private validateDateRange(startDate: string, endDate: string) {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (
      !startDate ||
      !endDate ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start >= end
    ) {
      throw new BadRequestException(
        'Invalid date range. End date must be after start date.',
      );
    }

    return { start, end };
  }

  createHotel(userId: string, dto: CreateHotelDto) {
    return this.hotelModel.create({
      ...dto,
      moderatorId: new Types.ObjectId(userId),
    });
