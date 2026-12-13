import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PaymentsModule } from './payments/payments.module';
import { CommonModule } from './common/common.module';
import { UsersModule } from './users/users.module';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { HotelsModule } from './hotels/hotels.module';
import { ReferenceDataModule } from './reference-data/reference-data.module';
import { BookingsModule } from './bookings/bookings.module';
import { FlightBookingsModule } from './flight-bookings/flight-bookings.module';
import { BlogModule } from './blog/blog.module';
import { ItinerariesModule } from './itineraries/itineraries.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AirlinesModule } from './airlines/airlines.module';
import { AirportsModule } from './airports/airports.module';
import { FlightsModule } from './flights/flights.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
      inject: [ConfigService],
    }),
    PaymentsModule,
    CommonModule,
    UsersModule,
    AdminModule,
    AuthModule,
    HotelsModule,
    ReferenceDataModule,
    BookingsModule,
    FlightBookingsModule,
    BlogModule,
    ItinerariesModule,
    NotificationsModule,
    AirlinesModule,
    AirportsModule,
    FlightsModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}