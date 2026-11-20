
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { HotelsController } from './hotels.controller';
import { HotelsService } from './hotels.service';
import { PaymentsModule } from '../payments/payments.module';

import { Hotel, HotelSchema } from './schemas/hotel.schema';
import { Room, RoomSchema } from './schemas/room.schema';

import {
  RoomAvailability,
  RoomAvailabilitySchema,
} from './schemas/room-availability.schema';

import {
  HotelBooking,
  HotelBookingSchema,
} from './schemas/hotel-booking.schema';

import {
  HotelReview,
  HotelReviewSchema,
} from './schemas/hotel-review.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Hotel.name,
        schema: HotelSchema,
      },
      {
        name: Room.name,
        schema: RoomSchema,
      },
      {
        name: RoomAvailability.name,
        schema: RoomAvailabilitySchema,
      },
      {
        name: HotelBooking.name,
        schema: HotelBookingSchema,
      },
      {
        name: HotelReview.name,
        schema: HotelReviewSchema,
      },
    ]),
    PaymentsModule,
  ],
  controllers: [HotelsController],
  providers: [HotelsService],
  exports: [HotelsService],
})
export class HotelsModule {}
