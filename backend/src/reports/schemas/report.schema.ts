import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ReportDocument = Report & Document;

export enum ReportTargetType {
  POST = 'POST',
  COMMENT = 'COMMENT',
  REVIEW = 'REVIEW',
  ITINERARY = 'ITINERARY',
}

export enum ReportStatus {
  PENDING = 'PENDING',
  DISMISSED = 'DISMISSED',
  RESOLVED = 'RESOLVED',
}

@Schema({ timestamps: true, versionKey: false })
export class Report {
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  reporter: Types.ObjectId;

  @Prop({
    type: String,
    enum: ReportTargetType,
    required: true,
  })
  targetType: ReportTargetType;

  @Prop({
    type: Types.ObjectId,
    required: true,
    index: true,
  })
  targetId: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    minlength: 5,
    maxlength: 300,
  })
  reason: string;

  @Prop({
    type: String,
    enum: ReportStatus,
    default: ReportStatus.PENDING,
    index: true,
  })
  status: ReportStatus;

  @Prop({ type: Date, default: null })
  handledAt?: Date | null;
}

export const ReportSchema = SchemaFactory.createForClass(Report);

// One user can report the same content only once.
ReportSchema.index(
  { reporter: 1, targetType: 1, targetId: 1 },
  { unique: true },
);