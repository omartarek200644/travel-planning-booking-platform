import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminHotelsController } from './admin-hotels.controller';
import { AuditLogService } from './audit-log.service';
import { User, UserSchema } from '../users/schemas/user.schema';
import { ModeratorAssignment, ModeratorAssignmentSchema } from './schemas/moderator-assignment.schema';
import { AuditLog, AuditLogSchema } from './schemas/audit-log.schema';
import { Hotel, HotelSchema } from '../hotels/schemas/hotel.schema';
import { HotelBooking, HotelBookingSchema } from '../hotels/schemas/hotel-booking.schema';
import { Airline, AirlineSchema } from '../airlines/schemas/airline.schema';
import { Flight, FlightSchema } from '../flights/schemas/flight.schema';
import { FlightBooking, FlightBookingSchema } from '../flight-bookings/schemas/flight-booking.schema';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: ModeratorAssignment.name, schema: ModeratorAssignmentSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: Hotel.name, schema: HotelSchema },
      { name: HotelBooking.name, schema: HotelBookingSchema },
      { name: Airline.name, schema: AirlineSchema },
      { name: Flight.name, schema: FlightSchema },
      { name: FlightBooking.name, schema: FlightBookingSchema },
    ]),
    UsersModule,
    NotificationsModule,
  ],
  controllers: [AdminController, AdminHotelsController],
  providers: [AdminService, AuditLogService],
  exports: [AdminService, AuditLogService],
})
export class AdminModule {}