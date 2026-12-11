import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';

export type PolicyAcceptanceDocument = HydratedDocument<PolicyAcceptance>;

@Schema({ timestamps: true })
export class PolicyAcceptance {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, enum: ['flight', 'hotel'] })
  bookingType!: string;

  @Prop({ type: Types.ObjectId, required: true })
  bookingId!: Types.ObjectId;

  @Prop({ required: true })
  policyId!: string;

  @Prop({ required: true })
  policyVersion!: string;

  @Prop({ required: true })
  acceptedAt!: Date;
}

export const PolicyAcceptanceSchema = SchemaFactory.createForClass(PolicyAcceptance);

// One acceptance per user, booking, policy and version. Stops duplicate records.
PolicyAcceptanceSchema.index(
  { userId: 1, bookingType: 1, bookingId: 1, policyId: 1, policyVersion: 1 },
  { unique: true },
);
