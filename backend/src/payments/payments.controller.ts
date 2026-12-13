import { Body, Controller, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import type Stripe from 'stripe';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  create(@Body() body: { amount: number; currency: string }): Promise<Stripe.PaymentIntent> {
    return this.payments.createPaymentIntent(body.amount, body.currency);
  }

  // Hotel checkout: returns the PaymentIntent the traveler pays with (owner only).
  @Post('hotel-bookings/:bookingId')
  @UseGuards(JwtAuthGuard)
  payHotelBooking(
    @Param('bookingId') bookingId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.payments.payForHotelBooking(userId, bookingId);
  }

  @Post('webhook')
  handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    return this.payments.handleWebhook(req.rawBody, signature);
  }
}