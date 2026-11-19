import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';

export type SeatHoldDocument = HydratedDocument<SeatHold>;
export type HoldStatus = 'held' | 'confirmed' | 'released' | 'expired';

@Schema({ timestamps: true })
export class SeatHold {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Flight', required: true })
  flightId!: Types.ObjectId;

  @Prop({ required: true })
  cabinClass!: string;

  @Prop({ required: true, min: 1 })
  seats!: number;

  @Prop({ required: true, enum: ['held', 'confirmed', 'released', 'expired'], default: 'held' })
  status!: HoldStatus;

  @Prop({ required: true })
  expiresAt!: Date;
}

export const SeatHoldSchema = SchemaFactory.createForClass(SeatHold);
SeatHoldSchema.index({ status: 1, expiresAt: 1 });
