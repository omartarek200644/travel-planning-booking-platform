import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module';

import { Flight, FlightSchema } from './schemas/flight.schema';
import { FlightsService } from './flights.service';
import { Airport, AirportSchema } from '../airports/schemas/airport.schema';
import { Airline, AirlineSchema } from '../airlines/schemas/airline.schema';
import { FlightsController } from './flights.controller';
import { PaymentsModule } from '../payments/payments.module';
import {
  FlightBooking,
  FlightBookingSchema,
} from '../flight-bookings/schemas/flight-booking.schema';



@Module({
  imports: [
   NotificationsModule,
   PaymentsModule,
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: Airport.name, schema: AirportSchema },
      { name: Airline.name, schema: AirlineSchema },
      { name: FlightBooking.name, schema: FlightBookingSchema },
    ]),
  ],
  controllers: [FlightsController],
  providers: [FlightsService],
  exports: [FlightsService],
})
export class FlightsModule {}