import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FlightBookingsController } from './flight-bookings.controller';
import { FlightBookingsService } from './flight-bookings.service';
import { Flight, FlightSchema } from '../flights/schemas/flight.schema';
import { FlightBooking, FlightBookingSchema } from './schemas/flight-booking.schema';
import { PolicyAcceptance, PolicyAcceptanceSchema } from '../bookings/schemas/policy-acceptance.schema';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [
    PaymentsModule,
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: FlightBooking.name, schema: FlightBookingSchema },
      { name: PolicyAcceptance.name, schema: PolicyAcceptanceSchema },
    ]),
  ],
  controllers: [FlightBookingsController],
  providers: [FlightBookingsService],
})
export class FlightBookingsModule {}
