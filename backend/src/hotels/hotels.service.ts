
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

    const room = await this.roomModel.findOne({
      _id: roomId,
      hotelId,
    });

    if (!room) {
      throw new NotFoundException('Room not found');
    }

    Object.assign(room, dto);

    return room.save();
  }

  async deleteRoom(
    hotelId: string,
    roomId: string,
    userId: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

    const result = await this.roomModel.deleteOne({
      _id: roomId,
      hotelId,
    });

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

    const room = await this.roomModel.findOne({
      _id: roomId,
      hotelId,
    });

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

    const availableRooms = rooms.filter((room) =>
      availableRoomIds.has(room._id.toString()),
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

  async searchHotels(query: SearchHotelsDto) {
    const {
      destination,
      checkInDate,
      checkOutDate,
      guests,
      minPrice,
      maxPrice,
      sortBy = 'name',
      sortOrder = 'asc',
      page = 1,
      limit = 10,
    } = query;

    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);

    if (
      !destination ||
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

    if (!Number.isInteger(guests) || guests < 1) {
      throw new BadRequestException('Guests must be at least 1.');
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

    const currentPage = Math.max(1, page);
    const pageSize = Math.min(100, Math.max(1, limit));

    const hotelFilter = {
      isActive: true,
      $or: [
        { city: { $regex: destination, $options: 'i' } },
        { country: { $regex: destination, $options: 'i' } },
      ],
    };

    const hotels = await this.hotelModel.find(hotelFilter).lean();

    const results = [];

    for (const hotel of hotels) {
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

      const rooms = await this.roomModel.find(roomFilter).lean();

      if (rooms.length === 0) {
        continue;
      }

      const roomIds = rooms.map((room) => room._id);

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

      const availableRooms = rooms.filter((room) =>
        availableRoomIds.has(room._id.toString()),
      );

      if (availableRooms.length === 0) {
        continue;
      }

      const lowestPrice = Math.min(
        ...availableRooms.map((room) => room.pricePerNight),
      );

      results.push({
        ...hotel,
        availableRooms,
        lowestPricePerNight: lowestPrice,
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
        minPrice,
        maxPrice,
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

  // HTL-16/18: Create a hotel booking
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

    const existingBookings = await this.hotelBookingModel.find({
      hotelId: new Types.ObjectId(hotelId),
      status: { $in: ['pending', 'confirmed'] },
      checkInDate: { $lt: end },
      checkOutDate: { $gt: start },
    });

    const nights = Math.ceil(
      (end.getTime() - start.getTime()) /
        (1000 * 60 * 60 * 24),
    );

    let totalCapacity = 0;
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

      totalCapacity += room.capacity * requestedRoom.quantity;

      totalPrice +=
        room.pricePerNight *
        requestedRoom.quantity *
        nights;

      bookedRooms.push({
        roomId: room._id,
        quantity: requestedRoom.quantity,
        pricePerNight: room.pricePerNight,
      });
    }

    if (totalCapacity < dto.guests) {
      throw new BadRequestException(
        'The selected rooms do not have enough capacity for all guests.',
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
      guests: dto.guests,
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

  // HTL-21: Cancel a user's hotel booking
  async cancelHotelBooking(
    bookingId: string,
    userId: string,
  ) {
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

    booking.status = 'cancelled';

    await booking.save();

    return {
      message: 'Hotel booking cancelled successfully',
      bookingReference: booking.bookingReference,
      status: booking.status,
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

  // HTL-24: Public hotel reviews and average rating
  async getHotelReviews(hotelId: string) {
    await this.getHotel(hotelId);

    const reviews = await this.hotelReviewModel
      .find({ hotelId: new Types.ObjectId(hotelId) })
      .sort({ createdAt: -1 })
      .lean();

    const totalReviews = reviews.length;
    const averageRating = totalReviews
      ? Math.round(
          (reviews.reduce((sum, review) => sum + review.rating, 0) /
            totalReviews) * 100,
        ) / 100
      : 0;

    return { hotelId, totalReviews, averageRating, reviews };
  }

}
