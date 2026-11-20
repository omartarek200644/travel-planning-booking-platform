import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED';
export type RefundStatus = 'PENDING' | 'REFUNDED' | 'FAILED';

export type FlightBookingDocument = HydratedDocument<FlightBooking>;

@Schema({ _id: false })
export class BookingPassenger {
  @Prop({ required: true })
  fullName!: string;

  @Prop({ required: true, type: Date })
  dateOfBirth!: Date;

  @Prop({ required: true })
  passportNumber!: string;

  @Prop({ required: true, min: 0, default: 0 })
  extraBags!: number;

  @Prop({ required: true, min: 0, default: 0 })
  extraBagWeightKg!: number;
}
export const BookingPassengerSchema = SchemaFactory.createForClass(BookingPassenger);

@Schema({ timestamps: true })
export class FlightBooking {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Flight', required: true })
  flightId!: Types.ObjectId;

  @Prop({ required: true })
  cabinClass!: string;

  @Prop({ required: true, min: 1 })
  seats!: number;

  @Prop({ type: [BookingPassengerSchema], required: true })
  passengers!: BookingPassenger[];

  @Prop({ required: true, min: 0 })
  baggageFee!: number;

  @Prop({ required: true, min: 0 })
  totalPrice!: number;

  @Prop({
    required: true,
    enum: ['PENDING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'EXPIRED', 'CANCELLED'],
    default: 'PENDING_PAYMENT',
  })
  status!: BookingStatus;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ sparse: true, index: true })
  paymentIntentId?: string;

  @Prop({ unique: true, sparse: true })
  reference?: string;

  @Prop()
  confirmedAt?: Date;

  // FLT-26: cancellation and refund details
  @Prop()
  cancelledAt?: Date;

  @Prop({ min: 0, max: 100 })
  refundPercent?: number;

  @Prop({ min: 0 })
  refundAmount?: number;

  @Prop({ enum: ['PENDING', 'REFUNDED', 'FAILED'] })
  refundStatus?: RefundStatus;

  @Prop()
  refundId?: string;
}

export const FlightBookingSchema = SchemaFactory.createForClass(FlightBooking);
FlightBookingSchema.index({ status: 1, expiresAt: 1 });
