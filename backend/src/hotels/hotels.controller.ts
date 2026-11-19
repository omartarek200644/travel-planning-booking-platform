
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
  CreateRoomDto,
  SearchHotelsDto,
  UpdateHotelDto,
  UpdateHotelPoliciesDto,
  UpdateRoomDto,
} from './dto/hotel.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('hotels')
export class HotelsController {
  constructor(private readonly hotels: HotelsService) {}

  @Get('search')
  searchHotels(@Query() query: SearchHotelsDto) {
    return this.hotels.searchHotels(query);
  }

  // HTL-15: Get available rooms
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

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateHotelDto) {
    return this.hotels.createHotel(userId, dto);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.hotels.getHotel(id);
  }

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

  @Post(':id/rooms')
  @UseGuards(JwtAuthGuard)
  createRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: CreateRoomDto,
  ) {
    return this.hotels.createRoom(id, userId, dto);
  }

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

  @Delete(':id/rooms/:roomId')
  @UseGuards(JwtAuthGuard)
  deleteRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
  ) {
    return this.hotels.deleteRoom(id, roomId, userId);
  }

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
