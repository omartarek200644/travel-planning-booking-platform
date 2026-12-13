import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DateTime } from 'luxon';

import { AirportsService } from './airports.service';
import { Airport, AirportDocument } from './schemas/airport.schema';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

type CreateAirportBody = {
  name: string;
  iataCode: string;
  city: string;
  country: string;
  timeZone: string;
};

@Controller('airports')
export class AirportsController {
  constructor(
    private readonly airportsService: AirportsService,
    @InjectModel(Airport.name)
    private readonly airportModel: Model<AirportDocument>,
  ) {}

  @Get()
  findAll() {
    return this.airportsService.findAll();
  }

  // Admin only: adds an airport that flights can use.
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async create(@Body() body: CreateAirportBody) {
    const name = body?.name?.trim() ?? '';
    const iataCode = body?.iataCode?.trim().toUpperCase() ?? '';
    const city = body?.city?.trim() ?? '';
    const country = body?.country?.trim() ?? '';
    const timeZone = body?.timeZone?.trim() ?? '';

    if (name.length < 2) {
      throw new BadRequestException('Airport name must be at least 2 characters');
    }

    if (!/^[A-Z]{3}$/.test(iataCode)) {
      throw new BadRequestException('IATA code must be exactly 3 letters');
    }

    if (city.length < 2 || country.length < 2) {
      throw new BadRequestException('City and country are required');
    }

    if (!timeZone || !DateTime.now().setZone(timeZone).isValid) {
      throw new BadRequestException(
        'Time zone must be a valid IANA name such as Africa/Cairo',
      );
    }

    const existing = await this.airportModel.exists({ iataCode });

    if (existing) {
      throw new ConflictException(`An airport with code ${iataCode} already exists`);
    }

    return this.airportModel.create({ name, iataCode, city, country, timeZone });
  }
}