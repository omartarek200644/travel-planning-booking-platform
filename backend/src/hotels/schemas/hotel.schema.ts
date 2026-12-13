import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type HotelDocument = HydratedDocument<Hotel>;

@Schema({ _id: false })
export class CancellationTier {
  // Refund applies when the cancellation happens at least this many days before check-in
  @Prop({ required: true, min: 0 })
  daysBeforeCheckIn: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercentage: number;
}

export const CancellationTierSchema =
  SchemaFactory.createForClass(CancellationTier);

@Schema({ timestamps: true })
export class Hotel {
  // Optional: an admin can create a hotel first and assign its moderator later.
  @Prop({ type: Types.ObjectId, ref: 'User', default: null, index: true })
  moderatorId?: Types.ObjectId | null;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  city: string;

  @Prop({ required: true, trim: true })
  country: string;

  @Prop({ default: '', trim: true })
  address: string;

  @Prop({ default: '' })
  description: string;

  // Star class from 1 to 5; null when the hotel has not set one
  @Prop({ type: Number, min: 1, max: 5, default: null })
  starClass?: number | null;

  @Prop({ type: [String], default: [] })
  amenities: string[];

  // Image URLs for the hotel gallery
  @Prop({ type: [String], default: [] })
  photos: string[];

  @Prop({ default: '15:00' })
  checkInTime: string;

  @Prop({ default: '12:00' })
  checkOutTime: string;

  @Prop({ default: '' })
  cancellationPolicy: string;

  @Prop({ type: [CancellationTierSchema], default: [] })
  cancellationTiers: CancellationTier[];

  @Prop({ default: true })
  isActive: boolean;
}

export const HotelSchema = SchemaFactory.createForClass(Hotel);
HotelSchema.index({ city: 1, country: 1 });