import { AirportsModule } from '../airports/airports.module';
import { FlightsModule } from '../flights/flights.module';
import { ExchangeRateService } from './exchange-rate.service';
import {
  ExchangeRate,
  ExchangeRateSchema,
} from './schemas/exchange-rate.schema';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReferenceDataModule } from '../reference-data/reference-data.module';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';
import { ItinerariesController } from './itineraries.controller';
import { ItinerariesService } from './itineraries.service';

@Module({
  imports: [
    MongooseModule.forFeature([
  { name: Itinerary.name, schema: ItinerarySchema },
  { name: ExchangeRate.name, schema: ExchangeRateSchema },
]),
    ReferenceDataModule,
AirportsModule,
  FlightsModule,
  controllers: [ItinerariesController],
  providers: [ItinerariesService, ExchangeRateService],
  exports: [ItinerariesService],
})
export class ItinerariesModule {}
