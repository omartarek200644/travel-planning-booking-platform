import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import { HotelsService } from './hotels.service';

import {
  CreateHotelDto,
  CreateHotelBookingDto,
  CreateHotelReviewDto,
  CreateRoomDto,
  SearchHotelsDto,
  UpdateHotelDto,
  UpdateHotelPoliciesDto,
  UpdateRoomDto,
} from './dto/hotel.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { UserRole } from '../users/schemas/user.schema';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('hotels')
export class HotelsController {
  constructor(private readonly hotels: HotelsService) {}

  // HTL-11/12: Search hotels
  @Get('search')
  searchHotels(@Query() query: SearchHotelsDto) {
    return this.hotels.searchHotels(query);
  }

  // Public catalog of active hotels with their active rooms
  @Get('catalog')
  getCatalog() {
    return this.hotels.getCatalog();
  }

  // Moderator: every hotel this account owns
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  getMyHotels(@CurrentUser('sub') userId: string) {
    return this.hotels.getMyHotels(userId);
  }

  // HTL-20: Current user's hotel bookings
  @Get('my-bookings')
  @UseGuards(JwtAuthGuard)
  getMyHotelBookings(@CurrentUser('sub') userId: string) {
    return this.hotels.getMyHotelBookings(userId);
  }

  // HTL-21: Cancel hotel booking
  @Delete('bookings/:bookingId')
  @UseGuards(JwtAuthGuard)
  cancelHotelBooking(
    @CurrentUser('sub') userId: string,
    @Param('bookingId') bookingId: string,
  ) {
    return this.hotels.cancelHotelBooking(bookingId, userId);
  }

  // HTL-15: Available rooms
  @Get(':id/rooms/available')
  getAvailableRooms(
    @Param('id') id: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('guests') guests: string,
  ) {
    return this.hotels.getAvailableRooms(
      id,
      startDate,
      endDate,
      Number(guests),
    );
  }

  // Public: active rooms of a hotel
  @Get(':id/rooms')
  getPublicRooms(@Param('id') id: string) {
    return this.hotels.getPublicRooms(id);
  }

  // Moderator: all rooms of their hotel, including inactive ones
  @Get(':id/rooms/manage')
  @UseGuards(JwtAuthGuard)
  getManageRooms(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ) {
    return this.hotels.getManageRooms(id, userId);
  }

  // HTL-24: Get hotel reviews
  @Get(':id/reviews')
  @UseGuards(OptionalJwtAuthGuard)
  getHotelReviews(
    @Param('id') id: string,
    @CurrentUser() user?: JwtPayload,
  ) {
    return this.hotels.getHotelReviews(
      id,
      user?.sub,
      user?.role === UserRole.ADMIN,
    );
  }

  // HTL-23: Create hotel review
  @Post(':id/reviews')
  @UseGuards(JwtAuthGuard)
  createHotelReview(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: CreateHotelReviewDto,
  ) {
    return this.hotels.createHotelReview(id, userId, dto);
  }

  // HTL-01: Create hotel. Admin only; the admin assigns the moderator afterwards.
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateHotelDto,
  ) {
    return this.hotels.createHotel(userId, dto);
  }

  // HTL-02: Get hotel
  @Get(':id')
  get(@Param('id') id: string) {
    return this.hotels.getHotel(id);
  }

  // HTL-02: Update hotel
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateHotelDto,
  ) {
    return this.hotels.updateHotel(id, userId, dto);
  }

  // HTL-09/10: Update hotel policies
  @Put(':id/policies')
  @UseGuards(JwtAuthGuard)
  updateHotelPolicies(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateHotelPoliciesDto,
  ) {
    return this.hotels.updateHotelPolicies(id, userId, dto);
  }

  // HTL-16/18: Create hotel booking
  @Post(':id/bookings')
  @UseGuards(JwtAuthGuard)
  createHotelBooking(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: CreateHotelBookingDto,
  ) {
    return this.hotels.createHotelBooking(id, userId, dto);
  }

  // HTL-22: Moderator hotel reservations
  @Get(':id/reservations')
  @UseGuards(JwtAuthGuard)
  getHotelReservations(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ) {
    return this.hotels.getHotelReservations(id, userId);
  }

  // HTL-03: Create room
  @Post(':id/rooms')
  @UseGuards(JwtAuthGuard)
  createRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: CreateRoomDto,
  ) {
    return this.hotels.createRoom(id, userId, dto);
  }

  // HTL-05: Update room
  @Patch(':id/rooms/:roomId')
  @UseGuards(JwtAuthGuard)
  updateRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Body() dto: UpdateRoomDto,
  ) {
    return this.hotels.updateRoom(id, roomId, userId, dto);
  }

  // HTL-06: Delete room
  @Delete(':id/rooms/:roomId')
  @UseGuards(JwtAuthGuard)
  deleteRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
  ) {
    return this.hotels.deleteRoom(id, roomId, userId);
  }

  // HTL-04: Create room availability
  @Post(':id/rooms/:roomId/availability')
  @UseGuards(JwtAuthGuard)
  createRoomAvailability(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Body() body: { startDate: string; endDate: string },
  ) {
    return this.hotels.createRoomAvailability(
      id,
      roomId,
      userId,
      body.startDate,
      body.endDate,
    );
  }

  // HTL-05: Update room availability
  @Patch(':id/rooms/:roomId/availability/:availabilityId')
  @UseGuards(JwtAuthGuard)
  updateRoomAvailability(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Param('availabilityId') availabilityId: string,
    @Body() body: { startDate: string; endDate: string },
  ) {
    return this.hotels.updateRoomAvailability(
      id,
      roomId,
      availabilityId,
      userId,
      body.startDate,
      body.endDate,
    );
  }

  // HTL-06: Delete room availability
  @Delete(':id/rooms/:roomId/availability/:availabilityId')
  @UseGuards(JwtAuthGuard)
  deleteRoomAvailability(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Param('availabilityId') availabilityId: string,
  ) {
    return this.hotels.deleteRoomAvailability(
      id,
      roomId,
      availabilityId,
      userId,
    );
  }

  // HTL-08: Get hotel availability
  @Get(':id/availability')
  @UseGuards(JwtAuthGuard)
  getHotelAvailability(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.hotels.getHotelAvailability(
      id,
      userId,
      startDate,
      endDate,
    );
  }
}