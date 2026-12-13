import {
  Body,
  Controller,
  Patch,
  Post,
  UseGuards,
  Param,
  Get,
  Query,
} from '@nestjs/common';

import { FlightsService } from './flights.service';
import { CreateFlightDto } from './dto/create-flight.dto';
import { CreateCabinDto } from './dto/create-cabin.dto';
import { UpdateCabinDto } from './dto/update-cabin.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { SearchFlightsDto } from './dto/search-flights.dto';

@Controller('flights')
export class FlightsController {
  constructor(private readonly flightsService: FlightsService) {}

  @Get('search')
  searchFlights(@Query() dto: SearchFlightsDto) {
    return this.flightsService.searchFlights(dto);
  }

  @Get('airline/my-flights')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  getAirlineFlights(
    @CurrentUser('assignedAirlineId') assignedAirlineId: string | undefined,
  ) {
    return this.flightsService.getAirlineFlights(assignedAirlineId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  create(
    @Body() dto: CreateFlightDto,
    @CurrentUser('assignedAirlineId') assignedAirlineId: string | undefined,
  ) {
    return this.flightsService.create(dto, assignedAirlineId);
  }

  @Post(':id/cabins')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  addCabin(
    @Param('id') flightId: string,
    @Body() dto: CreateCabinDto,
    @CurrentUser('assignedAirlineId') assignedAirlineId: string | undefined,
  ) {
    return this.flightsService.addCabin(flightId, dto, assignedAirlineId);
  }

  // Cabins are identified by class name (e.g. "Economy"), since they have no _id.
  @Patch(':id/cabins/:cabinClass')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  updateCabin(
    @Param('id') flightId: string,
    @Param('cabinClass') cabinClass: string,
    @Body() dto: UpdateCabinDto,
    @CurrentUser('assignedAirlineId') assignedAirlineId: string | undefined,
  ) {
    return this.flightsService.updateCabin(
      flightId,
      cabinClass,
      dto,
      assignedAirlineId,
    );
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  updateFlight(
    @Param('id') flightId: string,
    @Body() dto: UpdateFlightDto,
    @CurrentUser('assignedAirlineId') assignedAirlineId: string | undefined,
  ) {
    return this.flightsService.updateFlight(
      flightId,
      dto,
      assignedAirlineId,
    );
  }

  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  cancelFlight(
    @Param('id') id: string,
    @CurrentUser('assignedAirlineId') assignedAirlineId: string,
  ) {
    return this.flightsService.cancelFlight(id, assignedAirlineId);
  }

  @Get(':id/bookings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  getFlightBookings(
    @Param('id') id: string,
    @CurrentUser('assignedAirlineId') assignedAirlineId: string,
  ) {
    return this.flightsService.getFlightBookings(id, assignedAirlineId);
  }

  @Get(':id/passengers/export')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  exportPassengers(
    @Param('id') id: string,
    @CurrentUser('assignedAirlineId') assignedAirlineId: string,
  ) {
    return this.flightsService.exportPassengers(id, assignedAirlineId);
  }

  @Get(':id')
  getFlightDetails(@Param('id') id: string) {
    return this.flightsService.getFlightDetails(id);
  }
}