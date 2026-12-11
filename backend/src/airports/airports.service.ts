import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Airport, AirportDocument } from './schemas/airport.schema';

@Injectable()
export class AirportsService {
  constructor(
    @InjectModel(Airport.name)
    private readonly airportModel: Model<AirportDocument>,
  ) {}

  async findAll() {
    return this.airportModel.find().sort({ name: 1 });
  }
async findByCity(city: string, country?: string) {
  const filter: any = {
    city: { $regex: `^${city.trim()}$`, $options: 'i' },
  };

  if (country) {
    filter.country = { $regex: `^${country.trim()}$`, $options: 'i' };
  }

  return this.airportModel.find(filter).sort({ name: 1 });
}
}
