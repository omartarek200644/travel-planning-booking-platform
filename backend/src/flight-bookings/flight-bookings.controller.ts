import { Body, Controller, Get, Param, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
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

  // FLT-25: grouped list of the user's bookings.
  @Get()
  list(@CurrentUser('sub') userId: string) {
    return this.service.listForUser(userId);
  }

  @Post(':id/pay')
  pay(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.startPayment(userId, id);
  }

  @Get(':id')
  confirmation(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.getConfirmation(userId, id);
  }

  // FLT-25: full booking details, available for any status the user owns.
  @Get(':id/details')
  details(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.getDetails(userId, id);
  }

  @Get(':id/eticket')
  async eticket(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const pdf = await this.service.getETicket(userId, id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="eticket-${id}.pdf"`,
    });
    res.end(pdf);
  }

  // FLT-26: the refund amount the user sees before confirming.
  @Get(':id/cancel-preview')
  cancelPreview(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.cancelPreview(userId, id);
  }

  // FLT-26: cancel the booking. The body must include { "confirmRefund": true }.
  @Post(':id/cancel')
  cancel(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: { confirmRefund?: boolean },
  ) {
    return this.service.cancelBooking(userId, id, body?.confirmRefund === true);
  }
}