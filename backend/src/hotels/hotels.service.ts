
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  CreateHotelDto,
  CreateRoomDto,
  UpdateHotelDto,
  UpdateRoomDto,
} from './dto/hotel.dto';

import { Hotel, HotelDocument } from './schemas/hotel.schema';
import { Room, RoomDocument } from './schemas/room.schema';
import {
  RoomAvailability,
  RoomAvailabilityDocument,
} from './schemas/room-availability.schema';

@Injectable()
export class HotelsService {
  constructor(
    @InjectModel(Hotel.name)
    private readonly hotelModel: Model<HotelDocument>,

    @InjectModel(Room.name)
    private readonly roomModel: Model<RoomDocument>,

    @InjectModel(RoomAvailability.name)
    private readonly availabilityModel: Model<RoomAvailabilityDocument>,
  ) {}

  private async getOwnedHotel(
    hotelId: string,
    userId: string,
  ): Promise<HotelDocument> {
    const hotel = await this.hotelModel.findById(hotelId);

    if (!hotel) throw new NotFoundException('Hotel not found');

    if (hotel.moderatorId.toString() !== userId) {
      throw new ForbiddenException(
        'You can only manage your assigned hotel',
      );
    }

    return hotel;
  }

  createHotel(userId: string, dto: CreateHotelDto) {
    return this.hotelModel.create({
      ...dto,
      moderatorId: new Types.ObjectId(userId),
    });
  }

  async getHotel(hotelId: string) {
    const hotel = await this.hotelModel.findById(hotelId);

    if (!hotel) throw new NotFoundException('Hotel not found');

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

    if (!room) throw new NotFoundException('Room not found');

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

    const room = await this.roomModel.findOne({
      _id: roomId,
      hotelId,
    });

    if (!room) throw new NotFoundException('Room not found');

    const overlapping = await this.availabilityModel.findOne({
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

  async getHotelAvailability(
    hotelId: string,
    userId: string,
    startDate: string,
    endDate: string,
  ) {
    await this.getOwnedHotel(hotelId, userId);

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
          (record) => record.roomId.toString() === room._id.toString(),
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
}
