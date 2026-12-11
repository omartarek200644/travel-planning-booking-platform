import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReferenceDataModule } from '../reference-data/reference-data.module';
import { City, CitySchema } from '../reference-data/schemas/city.schema';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';
import { ExchangeRate, ExchangeRateSchema } from './schemas/exchange-rate.schema';
import { ItinerariesController } from './itineraries.controller';
import { ItinerariesService } from './itineraries.service';
import { ExchangeRateService } from './exchange-rate.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Itinerary.name, schema: ItinerarySchema },
      { name: ExchangeRate.name, schema: ExchangeRateSchema },
      { name: City.name, schema: CitySchema },
    ]),
    ReferenceDataModule,
  ],
  controllers: [ItinerariesController],
  providers: [ItinerariesService, ExchangeRateService],
  exports: [ItinerariesService],
})
export class ItinerariesModule {}