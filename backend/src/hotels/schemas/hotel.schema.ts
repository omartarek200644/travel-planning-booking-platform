import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type HotelDocument = HydratedDocument<Hotel>;

@Schema({ timestamps: true })
export class Hotel {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  moderatorId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  city: string;

  @Prop({ required: true, trim: true })
  country: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ default: '15:00' })
  checkInTime: string;

  @Prop({ default: '12:00' })
  checkOutTime: string;

  @Prop({ default: '' })
  cancellationPolicy: string;

  @Prop({ default: true })
  isActive: boolean;
}

export const HotelSchema = SchemaFactory.createForClass(Hotel);
HotelSchema.index({ city: 1, country: 1 });
