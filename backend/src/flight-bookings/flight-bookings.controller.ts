import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { FlightBookingsService } from './flight-bookings.service';
import { CreateHoldDto } from './dto/create-hold.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('flight-bookings')
@UseGuards(JwtAuthGuard)
export class FlightBookingsController {
  constructor(private readonly service: FlightBookingsService) {}

  @Post('summary')
  summary(@Body() dto: CreateHoldDto) {
    return this.service.summary(dto);
  }

  @Post('hold')
  hold(@CurrentUser('sub') userId: string, @Body() dto: CreateHoldDto) {
    return this.service.createHold(userId, dto);
  }

  @Post(':id/pay')
  pay(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.startPayment(userId, id);
  }
}
