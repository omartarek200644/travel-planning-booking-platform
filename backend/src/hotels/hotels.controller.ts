
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { HotelsService } from './hotels.service';
import {
  CreateHotelDto,
  CreateRoomDto,
  UpdateHotelDto,
  UpdateRoomDto,
} from './dto/hotel.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('hotels')
@UseGuards(JwtAuthGuard)
export class HotelsController {
  constructor(private readonly hotels: HotelsService) {}

  @Post()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateHotelDto) {
    return this.hotels.createHotel(userId, dto);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.hotels.getHotel(id);
  }

  @Patch(':id')
  update(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateHotelDto,
  ) {
    return this.hotels.updateHotel(id, userId, dto);
  }

  @Post(':id/rooms')
  createRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: CreateRoomDto,
  ) {
    return this.hotels.createRoom(id, userId, dto);
  }

  @Patch(':id/rooms/:roomId')
  updateRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Body() dto: UpdateRoomDto,
  ) {
    return this.hotels.updateRoom(id, roomId, userId, dto);
  }

  @Delete(':id/rooms/:roomId')
  deleteRoom(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
  ) {
    return this.hotels.deleteRoom(id, roomId, userId);
  }

  @Post(':id/rooms/:roomId/availability')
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

  @Get(':id/availability')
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
