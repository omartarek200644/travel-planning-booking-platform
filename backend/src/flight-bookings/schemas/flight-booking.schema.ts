import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';

export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED';
export type FlightBookingDocument = HydratedDocument<FlightBooking>;

@Schema({ _id: false })
export class BookingPassenger {
  @Prop({ required: true })
  fullName!: string;

  @Prop({ required: true })
  dateOfBirth!: Date;

  @Prop({ required: true })
  passportNumber!: string;

  @Prop({ required: true, min: 0 })
  extraBags!: number;

  @Prop({ required: true, min: 0 })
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

  @Prop({ type: String, index: true, sparse: true })
  paymentIntentId?: string;

  @Prop({ type: String, unique: true, sparse: true })
  reference?: string;

  @Prop({ type: Date })
  confirmedAt?: Date;
}

export const FlightBookingSchema = SchemaFactory.createForClass(FlightBooking);
FlightBookingSchema.index({ status: 1, expiresAt: 1 });
