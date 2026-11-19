import { Body, Controller, Delete, Get, Headers, Param, Patch, Post } from '@nestjs/common';
import { HotelsService } from './hotels.service';
import { CreateHotelDto, CreateRoomDto, UpdateHotelDto, UpdateRoomDto } from './dto/hotel.dto';

// TEMPORARY: the user id comes from a header until Member 2's auth guard is merged.
// Replace every `userId` header with the authenticated user before submission.
@Controller('hotels')
export class HotelsController {
  constructor(private readonly hotels: HotelsService) {}

  @Post()
  create(@Headers('x-user-id') userId: string, @Body() dto: CreateHotelDto) {
    return this.hotels.createHotel(userId, dto);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.hotels.getHotel(id);
  }

  @Patch(':id')
  update(@Headers('x-user-id') userId: string, @Param('id') id: string, @Body() dto: UpdateHotelDto) {
    return this.hotels.updateHotel(id, userId, dto);
  }

  @Post(':id/rooms')
  createRoom(@Headers('x-user-id') userId: string, @Param('id') id: string, @Body() dto: CreateRoomDto) {
    return this.hotels.createRoom(id, userId, dto);
  }

  @Patch(':id/rooms/:roomId')
  updateRoom(
    @Headers('x-user-id') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
    @Body() dto: UpdateRoomDto,
  ) {
    return this.hotels.updateRoom(id, roomId, userId, dto);
  }

  @Delete(':id/rooms/:roomId')
  deleteRoom(
    @Headers('x-user-id') userId: string,
    @Param('id') id: string,
    @Param('roomId') roomId: string,
  ) {
    return this.hotels.deleteRoom(id, roomId, userId);
  }
}
