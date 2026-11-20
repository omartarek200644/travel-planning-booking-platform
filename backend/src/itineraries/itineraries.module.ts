import { HotelsModule } from '../hotels/hotels.module';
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
 HotelsModule,
  ],
  controllers: [ItinerariesController],
  providers: [ItinerariesService, ExchangeRateService],
  exports: [ItinerariesService],
})
export class ItinerariesModule {}
