import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ModeratorAssignmentDocument = ModeratorAssignment & Document;

export enum ProviderType {
  AIRLINE = 'airline',
  HOTEL = 'hotel',
}

@Schema({ timestamps: true, versionKey: false })
export class ModeratorAssignment {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: ProviderType, required: true, index: true })
  providerType: ProviderType;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  providerId: Types.ObjectId;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ type: Date, default: null })
  assignedAt: Date | null;

  @Prop({ type: Date, default: null })
  revokedAt: Date | null;
}

export const ModeratorAssignmentSchema =
  SchemaFactory.createForClass(ModeratorAssignment);

// Compound unique index - a user can only have one active assignment per provider
ModeratorAssignmentSchema.index(
  { userId: 1, providerType: 1, isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

// Index for finding assignments by provider
ModeratorAssignmentSchema.index({ providerType: 1, providerId: 1, isActive: 1 });
ModeratorAssignmentSchema.index({ userId: 1, isActive: 1 });