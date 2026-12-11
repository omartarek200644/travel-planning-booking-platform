import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type HotelBookingDocument = HydratedDocument<HotelBooking>;

@Schema({ _id: false })
export class BookedRoom {
  @Prop({ type: Types.ObjectId, ref: 'Room', required: true })
  roomId: Types.ObjectId;

  @Prop({ required: true, min: 1 })
  quantity: number;

  @Prop({ required: true, min: 0 })
  pricePerNight: number;
}

export const BookedRoomSchema =
  SchemaFactory.createForClass(BookedRoom);

@Schema({ timestamps: true })
export class HotelBooking {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Hotel', required: true, index: true })
  hotelId: Types.ObjectId;

  @Prop({ type: [BookedRoomSchema], required: true })
  rooms: BookedRoom[];

  @Prop({ required: true })
  checkInDate: Date;

  @Prop({ required: true })
  checkOutDate: Date;

  @Prop({ required: true, min: 1 })
  guests: number;

  @Prop({ required: true, min: 0 })
  totalPrice: number;

  @Prop({
    required: true,
    enum: ['pending', 'confirmed', 'cancelled'],
    default: 'pending',
  })
  status: string;

  @Prop({ required: true, unique: true })
  bookingReference: string;

  @Prop({ type: String, unique: true, sparse: true })
  paymentIntentId?: string;

  @Prop({
    enum: ['unpaid', 'pending', 'paid', 'failed', 'refunded'],
    default: 'unpaid',
  })
  paymentStatus: string;

  @Prop({ type: String })
  currency?: string;

  @Prop({ type: Date })
  paidAt?: Date;

  @Prop({ type: String })
  refundId?: string;

  @Prop({ min: 0, default: 0 })
  refundAmount: number;

  @Prop({
    enum: ['NONE', 'PENDING', 'REFUNDED', 'FAILED'],
    default: 'NONE',
  })
  refundStatus: string;
}

export const HotelBookingSchema =
  SchemaFactory.createForClass(HotelBooking);
