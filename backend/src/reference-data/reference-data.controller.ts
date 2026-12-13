import { Controller, Get, Query } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Country } from './schemas/country.schema';
import { City } from './schemas/city.schema';

@Controller('reference-data')
export class ReferenceDataController {
  constructor(
    @InjectModel(Country.name)
    private readonly countryModel: Model<Country>,
    @InjectModel(City.name)
    private readonly cityModel: Model<City>,
  ) {}

  // GET /api/reference-data/cities?countries=Egypt,France
  // Returns cities in the given countries (by country name), or every city when
  // no countries are given. Each city includes its country name for display.
  @Get('cities')
  async listCities(@Query('countries') countries?: string | string[]) {
    const countryDocs = await this.countryModel
      .find()
      .select('code name')
      .lean();

    const nameByCode = new Map(
      countryDocs.map((country) => [country.code.toUpperCase(), country.name]),
    );

    const raw = Array.isArray(countries) ? countries.join(',') : countries ?? '';
    const requested = raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    let filter: Record<string, unknown> = {};

    if (requested.length > 0) {
      const codes = countryDocs
        .filter((country) => requested.includes(country.name.toLowerCase()))
        .map((country) => country.code.toUpperCase());

      filter = { countryCode: { $in: codes } };
    }

    const cities = await this.cityModel.find(filter).lean();

    return cities
      .map((city) => ({
        name: city.name,
        countryCode: city.countryCode.toUpperCase(),
        countryName: nameByCode.get(city.countryCode.toUpperCase()) ?? city.countryCode,
      }))
      .sort(
        (a, b) =>
          a.countryName.localeCompare(b.countryName) ||
          a.name.localeCompare(b.name),
      );
  }
}