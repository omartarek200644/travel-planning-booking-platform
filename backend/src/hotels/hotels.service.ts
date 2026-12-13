import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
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
import { PaymentsService } from '../payments/payments.service';
import { quoteCancellation } from '../flight-bookings/cancellation';

// How long an unpaid (pending) booking keeps a room held before it is released.
// HTL-18: the hold lasts 10 minutes.
const HOLD_MINUTES = 10;

@Injectable()
export class HotelsService {
  private readonly logger = new Logger(HotelsService.name);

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

    private readonly payments: PaymentsService,
  ) {}

  private async getOwnedHotel(
    hotelId: string,
    userId: string,
  ): Promise<HotelDocument> {
    const hotel = await this.hotelModel.findById(hotelId);

    if (!hotel) {
      throw new NotFoundException('Hotel not found');
    }

    if (!hotel.moderatorId || hotel.moderatorId.toString() !== userId) {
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

  // A booking holds units only if it is confirmed, or if it is pending
  // and was created within the hold window. Used by every availability check
  // so search, room listing and the booking step all agree.
  private activeBookingFilter(now: Date = new Date()): Record<string, any> {
    const holdCutoff = new Date(now.getTime() - HOLD_MINUTES * 60 * 1000);

    return {
      $or: [
        { status: 'confirmed' },
        { status: 'pending', createdAt: { $gt: holdCutoff } },
      ],
    };
  }

  // Units still free for each room across the given dates.
  private async remainingUnitsByRoom(
    hotelId: Types.ObjectId,
    rooms: { _id: Types.ObjectId; totalUnits: number }[],
    start: Date,
    end: Date,
  ): Promise<Map<string, number>> {
    const bookings = await this.hotelBookingModel
      .find({
        hotelId,
        checkInDate: { $lt: end },
        checkOutDate: { $gt: start },
        ...this.activeBookingFilter(),
      })
      .lean();

    const remaining = new Map<string, number>();

    for (const room of rooms) {
      const roomId = room._id.toString();

      const taken = bookings.reduce((total, booking) => {
        const matchingRoom = booking.rooms.find(
          (item) => item.roomId.toString() === roomId,
        );

        return total + (matchingRoom?.quantity ?? 0);
      }, 0);

      remaining.set(roomId, (room.totalUnits ?? 0) - taken);
    }

    return remaining;
  }

  createHotel(userId: string, dto: CreateHotelDto) {
    return this.hotelModel.create({
      ...dto,
      moderatorId: new Types.ObjectId(userId),
    });
  }

  async getHotel(hotelId: string) {
    const hotel = await this.hotelModel.findById(hotelId);

    if (!hotel) {
      throw new NotFoundException('Hotel not found');
    }

    return hotel;
  }

  async updateHotel(
    hotelId: string,
    userId: string,
    dto: UpdateHotelDto,
  ) {
    const hotel = await this.getOwnedHotel(hotelId, userId);

    Object.assign(hotel, dto);

    return hotel.save();
  }

  async updateHotelPolicies(
    hotelId: string,
    userId: string,
    dto: UpdateHotelPoliciesDto,
  ) {
    const hotel = await this.getOwnedHotel(hotelId, userId);

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one policy field must be provided.',
      );
    }

    Object.assign(hotel, dto);

    return hotel.save();
  }

  async createRoom(
    hotelId: string,
    userId: string,
    dto: CreateRoomDto,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    return this.roomModel.create({
      ...dto,
      hotelId: new Types.ObjectId(hotelId),
    });
  }

  async updateRoom(
    hotelId: string,
    roomId: string,
    userId: string,
    dto: UpdateRoomDto,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    const room = await this.roomModel
      .findOne({
        _id: new Types.ObjectId(roomId),
        hotelId: new Types.ObjectId(hotelId),
      })
      .exec();

    if (!room) {
      throw new NotFoundException('Room not found');
    }

    Object.assign(room, dto);

    return room.save();
  }

  // HTL-06: a room can be deleted only if it has never been reserved.
  // Use deactivation (isActive: false) for rooms that have bookings.
  async deleteRoom(
    hotelId: string,
    roomId: string,
    userId: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    const reserved = await this.hotelBookingModel.exists({
      hotelId: new Types.ObjectId(hotelId),
      'rooms.roomId': new Types.ObjectId(roomId),
    });

    if (reserved) {
      throw new ConflictException(
        'This room has reservations, so it cannot be deleted. Deactivate it instead.',
      );
    }

    const result = await this.roomModel
      .deleteOne({
        _id: new Types.ObjectId(roomId),
        hotelId: new Types.ObjectId(hotelId),
      })
      .exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException('Room not found');
    }

    await this.availabilityModel.deleteMany({
      hotelId: new Types.ObjectId(hotelId),
      roomId: new Types.ObjectId(roomId),
    });

    return { deleted: true };
  }

  async createRoomAvailability(
    hotelId: string,
    roomId: string,
    userId: string,
    startDate: string,
    endDate: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    const { start, end } = this.validateDateRange(
      startDate,
      endDate,
    );

    const room = await this.roomModel
      .findOne({
        _id: new Types.ObjectId(roomId),
        hotelId: new Types.ObjectId(hotelId),
      })
      .exec();

    if (!room) {
      throw new NotFoundException('Room not found');
    }

    const overlapping = await this.availabilityModel.findOne({
      hotelId: new Types.ObjectId(hotelId),
      roomId: new Types.ObjectId(roomId),
      startDate: { $lt: end },
      endDate: { $gt: start },
    });

    if (overlapping) {
      throw new BadRequestException(
        'This date range overlaps an existing availability range.',
      );
    }

    return this.availabilityModel.create({
      hotelId: new Types.ObjectId(hotelId),
      roomId: new Types.ObjectId(roomId),
      startDate: start,
      endDate: end,
    });
  }

  async updateRoomAvailability(
    hotelId: string,
    roomId: string,
    availabilityId: string,
    userId: string,
    startDate: string,
    endDate: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    const { start, end } = this.validateDateRange(
      startDate,
      endDate,
    );

    const availability = await this.availabilityModel.findOne({
      _id: availabilityId,
      hotelId: new Types.ObjectId(hotelId),
      roomId: new Types.ObjectId(roomId),
    });

    if (!availability) {
      throw new NotFoundException(
        'Room availability record not found',
      );
    }

    const overlapping = await this.availabilityModel.findOne({
      _id: { $ne: availability._id },
      hotelId: new Types.ObjectId(hotelId),
      roomId: new Types.ObjectId(roomId),
      startDate: { $lt: end },
      endDate: { $gt: start },
    });

    if (overlapping) {
      throw new BadRequestException(
        'This date range overlaps an existing availability range.',
      );
    }

    availability.startDate = start;
    availability.endDate = end;

    return availability.save();
  }

  async deleteRoomAvailability(
    hotelId: string,
    roomId: string,
    availabilityId: string,
    userId: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    const result = await this.availabilityModel.deleteOne({
      _id: availabilityId,
      hotelId: new Types.ObjectId(hotelId),
      roomId: new Types.ObjectId(roomId),
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException(
        'Room availability record not found',
      );
    }

    return { deleted: true };
  }

  async getAvailableRooms(
    hotelId: string,
    startDate: string,
    endDate: string,
    guests: number,
  ) {
    const hotel = await this.getHotel(hotelId);

    if (!hotel.isActive) {
      throw new NotFoundException('Hotel is not available');
    }

    const { start, end } = this.validateDateRange(
      startDate,
      endDate,
    );

    if (!Number.isInteger(guests) || guests < 1) {
      throw new BadRequestException('Guests must be at least 1.');
    }

    const rooms = await this.roomModel.find({
      hotelId: new Types.ObjectId(hotelId),
      isActive: true,
      capacity: { $gte: guests },
    }).lean();

    if (rooms.length === 0) {
      return {
        hotelId,
        startDate: start,
        endDate: end,
        guests,
        rooms: [],
      };
    }

    const roomIds = rooms.map((room) => room._id);

    const availabilityRecords = await this.availabilityModel.find({
      hotelId: new Types.ObjectId(hotelId),
      roomId: { $in: roomIds },
      startDate: { $lte: start },
      endDate: { $gte: end },
    }).lean();

    const availableRoomIds = new Set(
      availabilityRecords.map((record) =>
        record.roomId.toString(),
      ),
    );

    const remaining = await this.remainingUnitsByRoom(
      new Types.ObjectId(hotelId),
      rooms,
      start,
      end,
    );

    const availableRooms = rooms.filter(
      (room) =>
        availableRoomIds.has(room._id.toString()) &&
        (remaining.get(room._id.toString()) ?? 0) >= 1,
    );

    return {
      hotelId,
      startDate: start,
      endDate: end,
      guests,
      totalAvailableRooms: availableRooms.length,
      rooms: availableRooms,
    };
  }

  async getHotelAvailability(
    hotelId: string,
    userId: string,
    startDate: string,
    endDate: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    const { start, end } = this.validateDateRange(
      startDate,
      endDate,
    );

    const rooms = await this.roomModel.find({
      hotelId: new Types.ObjectId(hotelId),
      isActive: true,
    });

    const availabilityRecords = await this.availabilityModel.find({
      hotelId: new Types.ObjectId(hotelId),
      startDate: { $lte: start },
      endDate: { $gte: end },
    });

    return {
      hotelId,
      startDate: start,
      endDate: end,
      rooms: rooms.map((room) => {
        const available = availabilityRecords.some(
          (record) =>
            record.roomId.toString() === room._id.toString(),
        );

        return {
          roomId: room._id,
          roomName: room.name,
          status: available ? 'Available' : 'Blocked',
          reservationReference: null,
        };
      }),
    };
  }

  // HTL-11 / HTL-15: search hotels for dates, room count, stars, price and rating.
  async searchHotels(query: SearchHotelsDto) {
    const {
      destination,
      checkInDate,
      checkOutDate,
      guests,
      minPrice,
      maxPrice,
      rooms: roomCount = 1,
      minRating,
      minStars,
      sortBy = 'name',
      sortOrder = 'asc',
      page = 1,
      limit = 10,
    } = query;

    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);

    if (
      !destination?.trim() ||
      !checkInDate ||
      !checkOutDate ||
      Number.isNaN(checkIn.getTime()) ||
      Number.isNaN(checkOut.getTime()) ||
      checkIn >= checkOut
    ) {
      throw new BadRequestException(
        'Please provide a destination and a valid check-in/check-out date range.',
      );
    }

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    if (checkIn < startOfToday) {
      throw new BadRequestException('Check-in date cannot be in the past.');
    }

    if (!Number.isInteger(guests) || guests < 1) {
      throw new BadRequestException('Guests must be at least 1.');
    }

    if (!Number.isInteger(roomCount) || roomCount < 1) {
      throw new BadRequestException('Rooms must be at least 1.');
    }

    if (
      (minPrice !== undefined && minPrice < 0) ||
      (maxPrice !== undefined && maxPrice < 0) ||
      (minPrice !== undefined &&
        maxPrice !== undefined &&
        minPrice > maxPrice)
    ) {
      throw new BadRequestException('Invalid price range.');
    }

    if (minRating !== undefined && (minRating < 0 || minRating > 5)) {
      throw new BadRequestException('Minimum rating must be between 0 and 5.');
    }

    if (minStars !== undefined && (minStars < 1 || minStars > 5)) {
      throw new BadRequestException('Minimum stars must be between 1 and 5.');
    }

    const currentPage = Math.max(1, page);
    const pageSize = Math.min(100, Math.max(1, limit));

    // Escape regex special characters so the destination is matched as plain text.
    const safeDestination = destination
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const hotelFilter: Record<string, any> = {
      isActive: true,
      $or: [
        { city: { $regex: safeDestination, $options: 'i' } },
        { country: { $regex: safeDestination, $options: 'i' } },
      ],
    };

    // Star class is set by the moderator on the hotel itself.
    if (minStars !== undefined) {
      hotelFilter.starClass = { $gte: minStars };
    }

    const hotels = await this.hotelModel.find(hotelFilter).lean();

    // Average rating from visible reviews only (hidden reviews never count).
    const ratingRows = await this.hotelReviewModel
      .aggregate<{ _id: Types.ObjectId; average: number }>([
        {
          $match: {
            hotelId: { $in: hotels.map((hotel) => hotel._id) },
            hidden: { $ne: true },
          },
        },
        { $group: { _id: '$hotelId', average: { $avg: '$rating' } } },
      ])
      .exec();

    const ratingByHotel = new Map<string, number>(
      ratingRows.map((row) => [
        row._id.toString(),
        Math.round(row.average * 100) / 100,
      ]),
    );

    const results = [];

    for (const hotel of hotels) {
      const hotelKey = hotel._id.toString();
      const averageRating = ratingByHotel.get(hotelKey) ?? 0;
      const hasReviews = ratingByHotel.has(hotelKey);

      // Hotels with no reviews yet are not hidden by the rating filter.
      // Hotels with reviews must meet the minimum.
      if (minRating !== undefined && hasReviews && averageRating < minRating) {
        continue;
      }

      const roomFilter: Record<string, any> = {
        hotelId: hotel._id,
        isActive: true,
        capacity: { $gte: guests },
      };

      if (minPrice !== undefined || maxPrice !== undefined) {
        roomFilter.pricePerNight = {};

        if (minPrice !== undefined) {
          roomFilter.pricePerNight.$gte = minPrice;
        }

        if (maxPrice !== undefined) {
          roomFilter.pricePerNight.$lte = maxPrice;
        }
      }

      const roomDocs = await this.roomModel.find(roomFilter).lean();

      if (roomDocs.length === 0) {
        continue;
      }

      const roomIds = roomDocs.map((room) => room._id);

      const availableRecords = await this.availabilityModel.find({
        hotelId: hotel._id,
        roomId: { $in: roomIds },
        startDate: { $lte: checkIn },
        endDate: { $gte: checkOut },
      }).lean();

      const availableRoomIds = new Set(
        availableRecords.map((record) =>
          record.roomId.toString(),
        ),
      );

      const remaining = await this.remainingUnitsByRoom(
        hotel._id,
        roomDocs,
        checkIn,
        checkOut,
      );

      const availableRooms = roomDocs.filter(
        (room) =>
          availableRoomIds.has(room._id.toString()) &&
          (remaining.get(room._id.toString()) ?? 0) >= 1,
      );

      // The hotel must have enough free rooms in total for the whole stay.
      const freeRooms = availableRooms.reduce(
        (total, room) => total + (remaining.get(room._id.toString()) ?? 0),
        0,
      );

      if (availableRooms.length === 0 || freeRooms < roomCount) {
        continue;
      }

      const lowestPrice = Math.min(
        ...availableRooms.map((room) => room.pricePerNight),
      );

      results.push({
        ...hotel,
        availableRooms,
        lowestPricePerNight: lowestPrice,
        averageRating,
        freeRooms,
      });
    }

    const sortDirection = sortOrder === 'desc' ? -1 : 1;

    results.sort((a, b) => {
      if (sortBy === 'price') {
        return (
          (a.lowestPricePerNight - b.lowestPricePerNight) *
          sortDirection
        );
      }

      if (sortBy === 'rating') {
        return (a.averageRating - b.averageRating) * sortDirection;
      }

      if (sortBy === 'city') {
        return (
          String(a.city).localeCompare(String(b.city)) *
          sortDirection
        );
      }

      return (
        String(a.name).localeCompare(String(b.name)) *
        sortDirection
      );
    });

    const totalResults = results.length;
    const totalPages = Math.ceil(totalResults / pageSize);

    const paginatedResults = results.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );

    return {
      filters: {
        destination,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        guests,
        rooms: roomCount,
        minPrice,
        maxPrice,
        minRating,
        minStars,
        sortBy,
        sortOrder,
      },
      pagination: {
        page: currentPage,
        limit: pageSize,
        totalResults,
        totalPages,
      },
      hotels: paginatedResults,
    };
  }

  // HTL-16/18: Create a hotel booking. Each room unit has its own occupants.
  async createHotelBooking(
    hotelId: string,
    userId: string,
    dto: CreateHotelBookingDto,
  ) {
    const hotel = await this.getHotel(hotelId);

    if (!hotel.isActive) {
      throw new BadRequestException('Hotel is not available');
    }

    const { start, end } = this.validateDateRange(
      dto.checkInDate,
      dto.checkOutDate,
    );

    if (!Number.isInteger(dto.guests) || dto.guests < 1) {
      throw new BadRequestException('Guests must be at least 1.');
    }

    const requestedRoomIds = dto.rooms.map((room) => room.roomId);

    if (new Set(requestedRoomIds).size !== requestedRoomIds.length) {
      throw new BadRequestException(
        'Each room type can only appear once in a booking.',
      );
    }

    const rooms = await this.roomModel.find({
      _id: {
        $in: requestedRoomIds.map(
          (id) => new Types.ObjectId(id),
        ),
      },
      hotelId: new Types.ObjectId(hotelId),
      isActive: true,
    });

    if (rooms.length !== requestedRoomIds.length) {
      throw new NotFoundException(
        'One or more rooms were not found or are inactive.',
      );
    }

    // Only confirmed bookings and recent pending holds count against stock.
    const existingBookings = await this.hotelBookingModel.find({
      hotelId: new Types.ObjectId(hotelId),
      checkInDate: { $lt: end },
      checkOutDate: { $gt: start },
      ...this.activeBookingFilter(),
    });

    const nights = Math.ceil(
      (end.getTime() - start.getTime()) /
        (1000 * 60 * 60 * 24),
    );

    let totalGuests = 0;
    let totalPrice = 0;

    const bookedRooms = [];

    for (const requestedRoom of dto.rooms) {
      const room = rooms.find(
        (item) =>
          item._id.toString() === requestedRoom.roomId,
      );

      if (!room) {
        throw new NotFoundException('Room not found');
      }

      const availability = await this.availabilityModel.findOne({
        hotelId: new Types.ObjectId(hotelId),
        roomId: room._id,
        startDate: { $lte: start },
        endDate: { $gte: end },
      });

      if (!availability) {
        throw new BadRequestException(
          `Room "${room.name}" is not available for the selected dates.`,
        );
      }

      const alreadyBooked = existingBookings.reduce(
        (total, booking) => {
          const matchingRoom = booking.rooms.find(
            (item) =>
              item.roomId.toString() === room._id.toString(),
          );

          return total + (matchingRoom?.quantity ?? 0);
        },
        0,
      );

      const remainingUnits = room.totalUnits - alreadyBooked;

      if (requestedRoom.quantity > remainingUnits) {
        throw new BadRequestException(
          `Not enough units available for room "${room.name}".`,
        );
      }

      // HTL-16: every room unit needs its own occupants.
      if (requestedRoom.occupancy.length !== requestedRoom.quantity) {
        throw new BadRequestException(
          `Enter the guests for each of the ${requestedRoom.quantity} unit(s) of "${room.name}".`,
        );
      }

      for (let index = 0; index < requestedRoom.occupancy.length; index++) {
        const unit = requestedRoom.occupancy[index];
        const occupants = unit.adults + unit.childrenAges.length;

        if (occupants > room.capacity) {
          throw new BadRequestException(
            `Unit ${index + 1} of "${room.name}" holds at most ${room.capacity} guest(s).`,
          );
        }

        totalGuests += occupants;
      }

      totalPrice +=
        room.pricePerNight *
        requestedRoom.quantity *
        nights;

      bookedRooms.push({
        roomId: room._id,
        quantity: requestedRoom.quantity,
        pricePerNight: room.pricePerNight,
        occupancy: requestedRoom.occupancy.map((unit) => ({
          adults: unit.adults,
          childrenAges: unit.childrenAges,
        })),
      });
    }

    if (totalGuests !== dto.guests) {
      throw new BadRequestException(
        'The guests in each room do not match the number of guests for the booking.',
      );
    }

    const bookingReference =
      `HTL-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`;

    return this.hotelBookingModel.create({
      userId: new Types.ObjectId(userId),
      hotelId: new Types.ObjectId(hotelId),
      rooms: bookedRooms,
      checkInDate: start,
      checkOutDate: end,
      guests: totalGuests,
      totalPrice,
      status: 'pending',
      bookingReference,
    });
  }

  // HTL-20: Get a user's hotel bookings
  async getMyHotelBookings(userId: string) {
    return this.hotelBookingModel
      .find({ userId: new Types.ObjectId(userId) })
      .populate('hotelId')
      .sort({ createdAt: -1 });
  }

  // HTL-22: Get reservations for the moderator's hotel
  async getHotelReservations(
    hotelId: string,
    userId: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    return this.hotelBookingModel
      .find({ hotelId: new Types.ObjectId(hotelId) })
      .populate('userId', 'name email')
      .populate('rooms.roomId')
      .sort({ createdAt: -1 });
  }

  // HTL-21 + HTL-10: Cancel a user's hotel booking.
  // An unpaid hold is released with no refund. A paid booking is cancelled and
  // refunded the amount the hotel's cancellation tiers allow, measured from check-in.
  async cancelHotelBooking(
    bookingId: string,
    userId: string,
  ) {
    if (!Types.ObjectId.isValid(bookingId)) {
      throw new NotFoundException('Hotel booking not found');
    }

    const booking = await this.hotelBookingModel.findOne({
      _id: bookingId,
      userId: new Types.ObjectId(userId),
    });

    if (!booking) {
      throw new NotFoundException('Hotel booking not found');
    }

    if (booking.status === 'cancelled') {
      throw new BadRequestException(
        'This booking has already been cancelled.',
      );
    }

    // Unpaid hold: release it and cancel the PaymentIntent. Nothing to refund.
    if (booking.status === 'pending') {
      const released = await this.hotelBookingModel
        .findOneAndUpdate(
          { _id: booking._id, status: 'pending' },
          { $set: { status: 'cancelled' } },
          { new: true },
        )
        .exec();

      if (!released) {
        throw new ConflictException(
          'This booking was just updated. Please refresh and try again.',
        );
      }

      if (booking.paymentIntentId) {
        await this.payments.cancelIntent(booking.paymentIntentId);
      }

      return {
        message: 'Hotel booking cancelled successfully',
        bookingReference: booking.bookingReference,
        status: 'cancelled',
        refundPercent: 0,
        refundAmount: 0,
        refundStatus: 'NONE',
      };
    }

    // Confirmed (paid) booking: work out the refund from the hotel's tiers.
    const hotel = await this.hotelModel.findById(booking.hotelId).lean();

    const quote = quoteCancellation({
      tiers: (hotel?.cancellationTiers ?? []).map((tier) => ({
        daysBeforeDeparture: tier.daysBeforeCheckIn,
        refundPercent: tier.refundPercentage,
      })),
      departureAt: booking.checkInDate,
      totalPrice: booking.totalPrice,
      now: new Date(),
    });

    if (!quote.cancellable) {
      throw new ConflictException(
        'This stay has already started, so it cannot be cancelled.',
      );
    }

    // Atomic: only one request can move a confirmed booking to cancelled.
    const cancelled = await this.hotelBookingModel
      .findOneAndUpdate(
        { _id: booking._id, status: 'confirmed' },
        {
          $set: {
            status: 'cancelled',
            refundAmount: quote.refundAmount,
            refundStatus: quote.refundAmount > 0 ? 'PENDING' : 'NONE',
          },
        },
        { new: true },
      )
      .exec();

    if (!cancelled) {
      throw new ConflictException('This booking is no longer confirmed.');
    }

    // Refund the amount the tiers allow. The Stripe webhook (refund.created /
    // refund.updated) records the final result and notifies the user.
    if (quote.refundAmount > 0) {
      if (booking.paymentIntentId) {
        try {
          const refund = await this.payments.createRefund(
            booking.paymentIntentId,
            Math.round(quote.refundAmount * 100),
            `hotel-cancel-refund-${booking._id.toString()}`,
            {
              source: 'backend-hotel-cancellation',
              hotelBookingId: booking._id.toString(),
            },
          );

          await this.hotelBookingModel
            .updateOne({ _id: booking._id }, { $set: { refundId: refund.id } })
            .exec();
        } catch (err) {
          this.logger.error(
            `Hotel cancellation refund failed for booking ${booking._id.toString()}`,
            err as Error,
          );
          await this.hotelBookingModel
            .updateOne({ _id: booking._id }, { $set: { refundStatus: 'FAILED' } })
            .exec();
        }
      } else {
        this.logger.error(
          `Hotel booking ${booking._id.toString()} has a refund due but no PaymentIntent`,
        );
        await this.hotelBookingModel
          .updateOne({ _id: booking._id }, { $set: { refundStatus: 'FAILED' } })
          .exec();
      }
    }

    const final = await this.hotelBookingModel.findById(booking._id).lean();

    return {
      message: 'Hotel booking cancelled successfully',
      bookingReference: booking.bookingReference,
      status: final?.status ?? 'cancelled',
      refundPercent: quote.refundPercent,
      refundAmount: quote.refundAmount,
      refundStatus: final?.refundStatus ?? 'NONE',
    };
  }

  // HTL-23: Review a hotel after a completed stay
  async createHotelReview(
    hotelId: string,
    userId: string,
    dto: CreateHotelReviewDto,
  ) {
    await this.getHotel(hotelId);

    if (!Types.ObjectId.isValid(dto.bookingId)) {
      throw new BadRequestException('Invalid booking id');
    }

    const booking = await this.hotelBookingModel.findOne({
      _id: new Types.ObjectId(dto.bookingId),
      hotelId: new Types.ObjectId(hotelId),
      userId: new Types.ObjectId(userId),
    });

    if (!booking) {
      throw new ForbiddenException('You can only review a hotel you booked');
    }

    if (booking.status !== 'confirmed' || booking.checkOutDate > new Date()) {
      throw new BadRequestException('Reviews require a completed, confirmed stay');
    }

    const existingReview = await this.hotelReviewModel.findOne({
      bookingId: booking._id,
    });

    if (existingReview) {
      throw new BadRequestException('This booking has already been reviewed');
    }

    try {
      return await this.hotelReviewModel.create({
        hotelId: new Types.ObjectId(hotelId),
        userId: new Types.ObjectId(userId),
        bookingId: booking._id,
        rating: dto.rating,
        comment: dto.comment.trim(),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new BadRequestException('This booking has already been reviewed');
      }
      throw error;
    }
  }

  // HTL-24: Public hotel reviews and average rating.
  // Hidden reviews (GEN-10) never count towards the average and are listed
  // only for their author and for admins.
  async getHotelReviews(hotelId: string, viewerId?: string, isAdmin = false) {
    await this.getHotel(hotelId);

    const all = await this.hotelReviewModel
      .find({ hotelId: new Types.ObjectId(hotelId) })
      .sort({ createdAt: -1 })
      .lean();

    const publicReviews = all.filter((review) => !review.hidden);

    const totalReviews = publicReviews.length;
    const averageRating = totalReviews
      ? Math.round(
          (publicReviews.reduce((sum, review) => sum + review.rating, 0) /
            totalReviews) * 100,
        ) / 100
      : 0;

    const reviews = isAdmin
      ? all
      : all.filter(
          (review) =>
            !review.hidden ||
            (!!viewerId && String(review.userId) === viewerId),
        );

    return { hotelId, totalReviews, averageRating, reviews };
  }

  // Moderator: every hotel this account owns (a moderator can own several)
  async getMyHotels(userId: string) {
    return this.hotelModel
      .find({ moderatorId: new Types.ObjectId(userId) })
      .sort({ name: 1 })
      .lean();
  }

  // Public catalog: active hotels with their active rooms
  async getCatalog() {
    const hotels = await this.hotelModel
      .find({ isActive: true })
      .sort({ name: 1 })
      .lean();

    const rooms = await this.roomModel
      .find({
        hotelId: { $in: hotels.map((hotel) => hotel._id) },
        isActive: true,
      })
      .sort({ pricePerNight: 1 })
      .lean();

    return hotels.map((hotel) => ({
      ...hotel,
      rooms: rooms.filter(
        (room) => room.hotelId.toString() === hotel._id.toString(),
      ),
    }));
  }

  // Public: active rooms of one active hotel
  async getPublicRooms(hotelId: string) {
    const hotel = await this.getHotel(hotelId);

    if (!hotel.isActive) {
      throw new NotFoundException('Hotel is not available');
    }

    return this.roomModel
      .find({ hotelId: new Types.ObjectId(hotelId), isActive: true })
      .sort({ pricePerNight: 1 })
      .lean();
  }

  // Moderator: all rooms of their hotel, including inactive ones
  async getManageRooms(hotelId: string, userId: string) {
    await this.getOwnedHotel(hotelId, userId);

    return this.roomModel
      .find({ hotelId: new Types.ObjectId(hotelId) })
      .sort({ name: 1 })
      .lean();
  }
}