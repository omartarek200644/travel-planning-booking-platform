import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateHotelDto, CreateRoomDto, UpdateHotelDto, UpdateRoomDto } from './dto/hotel.dto';
import { Hotel, HotelDocument } from './schemas/hotel.schema';
import { Room, RoomDocument } from './schemas/room.schema';

@Injectable()
export class HotelsService {
  constructor(
    @InjectModel(Hotel.name) private readonly hotelModel: Model<HotelDocument>,
    @InjectModel(Room.name) private readonly roomModel: Model<RoomDocument>,
  ) {}

  private async getOwnedHotel(hotelId: string, userId: string): Promise<HotelDocument> {
    const hotel = await this.hotelModel.findById(hotelId);
    if (!hotel) throw new NotFoundException('Hotel not found');
    if (hotel.moderatorId.toString() !== userId) {
      throw new ForbiddenException('You can only manage your assigned hotel');
    }
    return hotel;
  }

  createHotel(userId: string, dto: CreateHotelDto) {
    return this.hotelModel.create({ ...dto, moderatorId: new Types.ObjectId(userId) });
  }

  async getHotel(hotelId: string) {
    const hotel = await this.hotelModel.findById(hotelId);
    if (!hotel) throw new NotFoundException('Hotel not found');
    return hotel;
  }

  async updateHotel(hotelId: string, userId: string, dto: UpdateHotelDto) {
    const hotel = await this.getOwnedHotel(hotelId, userId);
    Object.assign(hotel, dto);
    return hotel.save();
  }

  async createRoom(hotelId: string, userId: string, dto: CreateRoomDto) {
    await this.getOwnedHotel(hotelId, userId);
    return this.roomModel.create({ ...dto, hotelId: new Types.ObjectId(hotelId) });
  }

  async updateRoom(hotelId: string, roomId: string, userId: string, dto: UpdateRoomDto) {
    await this.getOwnedHotel(hotelId, userId);
    const room = await this.roomModel.findOne({ _id: roomId, hotelId });
    if (!room) throw new NotFoundException('Room not found');
    Object.assign(room, dto);
    return room.save();
  }

  async deleteRoom(hotelId: string, roomId: string, userId: string) {
    await this.getOwnedHotel(hotelId, userId);
    const result = await this.roomModel.deleteOne({ _id: roomId, hotelId });
    if (result.deletedCount === 0) throw new NotFoundException('Room not found');
    return { deleted: true };
  }
}
