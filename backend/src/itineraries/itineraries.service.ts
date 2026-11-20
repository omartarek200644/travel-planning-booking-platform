import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { Itinerary, ItineraryDocument } from './schemas/itinerary.schema';
import { CreateItineraryDto } from './dto/create-itinerary.dto';
import { UpdateItineraryDto } from './dto/update-itinerary.dto';

@Injectable()
export class ItinerariesService {
  constructor(@InjectModel(Itinerary.name) private readonly model: Model<ItineraryDocument>) {}

  async create(userId: string, dto: CreateItineraryDto) {
    return this.model.create({ ...dto, ownerId: new Types.ObjectId(userId), startDate: new Date(dto.startDate), displayCurrency: dto.displayCurrency?.toUpperCase() ?? 'USD' });
  }

  async findMine(userId: string) {
    return this.model.find({ ownerId: userId }).sort({ createdAt: -1 }).lean();
  }

  async findOne(id: string, userId?: string) {
    if (!isValidObjectId(id)) throw new NotFoundException('Itinerary not found');
    const itinerary = await this.model.findById(id).lean();
    if (!itinerary) throw new NotFoundException('Itinerary not found');
    if (!itinerary.isPublic && (!userId || itinerary.ownerId.toString() !== userId)) throw new ForbiddenException('You cannot access this private itinerary');
    return itinerary;
  }

  async update(id: string, userId: string, dto: UpdateItineraryDto) {
    const itinerary = await this.model.findOne({ _id: id, ownerId: userId });
    if (!itinerary) throw new NotFoundException('Itinerary not found');
    Object.assign(itinerary, dto);
    if (dto.startDate) itinerary.startDate = new Date(dto.startDate);
    if (dto.displayCurrency) itinerary.displayCurrency = dto.displayCurrency.toUpperCase();
    return itinerary.save();
  }

  async remove(id: string, userId: string) {
    const deleted = await this.model.findOneAndDelete({ _id: id, ownerId: userId });
    if (!deleted) throw new NotFoundException('Itinerary not found');
    return { message: 'Itinerary deleted successfully' };
  }
}
