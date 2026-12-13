import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Airline, AirlineDocument } from './schemas/airline.schema';
import { CreateAirlineDto, UpdateAirlineDto } from './dto/airlines.dto';
import { UpdateBaggagePolicyDto } from './dto/update-baggage-policy.dto';
import { UpdateCancellationPolicyDto } from './dto/update-cancellation-policy.dto';

@Injectable()
export class AirlinesService {
  constructor(
    @InjectModel(Airline.name)
    private readonly airlineModel: Model<AirlineDocument>,
  ) {}

  async create(dto: CreateAirlineDto) {
    return this.airlineModel.create({
      ...dto,
      logoUrl: '',
    });
  }

  async findOne(id: string) {
    const airline = await this.airlineModel.findById(id);

    if (!airline) {
      throw new NotFoundException('Airline not found');
    }

    return airline;
  }

  async update(
    id: string,
    assignedAirlineId: string | null | undefined,
    dto: UpdateAirlineDto,
  ) {
    const airline = await this.findOne(id);

    if (!assignedAirlineId || assignedAirlineId !== id) {
      throw new ForbiddenException(
        'You can only update your assigned airline',
      );
    }

    if (dto.code) {
      const codeTaken = await this.airlineModel.exists({
        code: dto.code,
        _id: { $ne: airline._id },
      });

      if (codeTaken) {
        throw new BadRequestException(
          'Another airline already uses this code',
        );
      }
    }

    return this.airlineModel.findByIdAndUpdate(
      airline._id,
      dto,
      { new: true, runValidators: true },
    );
  }

  async updateLogo(id: string, logoUrl: string) {
    const airline = await this.findOne(id);

    airline.logoUrl = logoUrl;

    return airline.save();
  }

  async updateBaggagePolicy(
    id: string,
    assignedAirlineId: string | null | undefined,
    dto: UpdateBaggagePolicyDto,
  ) {
    const airline = await this.findOne(id);

    if (!assignedAirlineId || assignedAirlineId !== id) {
      throw new ForbiddenException(
        'You can only update your assigned airline',
      );
    }

    airline.pricePerExtraBag = dto.pricePerExtraBag;
    airline.maxExtraBagsPerPassenger = dto.maxExtraBagsPerPassenger;

    return airline.save();
  }

  async updateCancellationPolicy(
    id: string,
    assignedAirlineId: string | null | undefined,
    dto: UpdateCancellationPolicyDto,
  ) {
    const airline = await this.findOne(id);

    if (!assignedAirlineId || assignedAirlineId !== id) {
      throw new ForbiddenException(
        'You can only update your assigned airline',
      );
    }

    const thresholds = dto.tiers.map(
      (tier) => tier.daysBeforeDeparture,
    );

    if (new Set(thresholds).size !== thresholds.length) {
      throw new BadRequestException(
        'Cancellation tiers must have unique day thresholds',
      );
    }

    airline.cancellationTiers = [...dto.tiers].sort(
      (a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture,
    );

    return airline.save();
  }
}