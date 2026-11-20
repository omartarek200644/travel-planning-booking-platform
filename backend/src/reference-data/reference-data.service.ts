
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Country } from './schemas/country.schema';
import { City } from './schemas/city.schema';
import { Airport } from './schemas/airport.schema';
import { Currency } from './schemas/currency.schema';

@Injectable()
export class ReferenceDataService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ReferenceDataService.name);

  constructor(
    @InjectModel(Country.name)
    private readonly countryModel: Model<Country>,
    @InjectModel(City.name)
    private readonly cityModel: Model<City>,
    @InjectModel(Airport.name)
    private readonly airportModel: Model<Airport>,
    @InjectModel(Currency.name)
    private readonly currencyModel: Model<Currency>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedReferenceData();
  }

  private async seedReferenceData(): Promise<void> {
    const countries = [
      { code: 'EG', name: 'Egypt' },
      { code: 'FR', name: 'France' },
      { code: 'GB', name: 'United Kingdom' },
      { code: 'US', name: 'United States' },
      { code: 'AE', name: 'United Arab Emirates' },
    ];

    const cities = [
      { name: 'Cairo', countryCode: 'EG' },
      { name: 'Alexandria', countryCode: 'EG' },
      { name: 'Paris', countryCode: 'FR' },
      { name: 'London', countryCode: 'GB' },
      { name: 'New York', countryCode: 'US' },
      { name: 'Dubai', countryCode: 'AE' },
    ];

    const airports = [
      {
        iataCode: 'CAI',
        name: 'Cairo International Airport',
        city: 'Cairo',
        countryCode: 'EG',
        timeZone: 'Africa/Cairo',
      },
      {
        iataCode: 'CDG',
        name: 'Charles de Gaulle Airport',
        city: 'Paris',
        countryCode: 'FR',
        timeZone: 'Europe/Paris',
      },
      {
        iataCode: 'LHR',
        name: 'Heathrow Airport',
        city: 'London',
        countryCode: 'GB',
        timeZone: 'Europe/London',
      },
      {
        iataCode: 'JFK',
        name: 'John F. Kennedy International Airport',
        city: 'New York',
        countryCode: 'US',
        timeZone: 'America/New_York',
      },
      {
        iataCode: 'DXB',
        name: 'Dubai International Airport',
        city: 'Dubai',
        countryCode: 'AE',
        timeZone: 'Asia/Dubai',
      },
    ];

    const currencies = [
      { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£' },
      { code: 'USD', name: 'US Dollar', symbol: '$' },
      { code: 'EUR', name: 'Euro', symbol: '€' },
      { code: 'GBP', name: 'British Pound', symbol: '£' },
      { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
    ];

    for (const country of countries) {
      await this.countryModel.updateOne(
        { code: country.code },
        { $setOnInsert: country },
        { upsert: true },
      );
    }

    for (const city of cities) {
      await this.cityModel.updateOne(
        { name: city.name, countryCode: city.countryCode },
        { $setOnInsert: city },
        { upsert: true },
      );
    }

    for (const airport of airports) {
      await this.airportModel.updateOne(
        { iataCode: airport.iataCode },
        { $setOnInsert: airport },
        { upsert: true },
      );
    }

    for (const currency of currencies) {
      await this.currencyModel.updateOne(
        { code: currency.code },
        { $setOnInsert: currency },
        { upsert: true },
      );
    }

    this.logger.log('Reference data seeding completed.');
  }
}
