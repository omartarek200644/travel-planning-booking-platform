import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get(':type/:id/policies')
  getPolicies(
    @Param('type') type: string,
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.bookings.getPolicies(type, id, userId);
  }

  @Post(':type/:id/accept-policies')
  acceptPolicies(
    @Param('type') type: string,
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.bookings.acceptPolicies(type, id, userId);
  }
}
