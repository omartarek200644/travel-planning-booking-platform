import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateItineraryDto } from './dto/create-itinerary.dto';
import { UpdateItineraryDto } from './dto/update-itinerary.dto';
import { ItinerariesService } from './itineraries.service';

@ApiTags('Itineraries')
@Controller('itineraries')
export class ItinerariesController {
  constructor(private readonly itineraries: ItinerariesService) {}

  @Post() @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateItineraryDto) { return this.itineraries.create(userId, dto); }

  @Get() @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  findMine(@CurrentUser('sub') userId: string) { return this.itineraries.findMine(userId); }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser('sub') userId?: string) { return this.itineraries.findOne(id, userId); }

  @Patch(':id') @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  update(@Param('id') id: string, @CurrentUser('sub') userId: string, @Body() dto: UpdateItineraryDto) { return this.itineraries.update(id, userId, dto); }

  @Delete(':id') @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  remove(@Param('id') id: string, @CurrentUser('sub') userId: string) { return this.itineraries.remove(id, userId); }
}
