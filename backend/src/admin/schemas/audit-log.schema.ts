import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type AuditLogDocument = AuditLog & Document;

@Schema({ timestamps: true })
export class AuditLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  adminId: Types.ObjectId;

  @Prop({ required: true })
  adminEmail: string;

  @Prop({ required: true, enum: [
    'USER_SUSPEND', 'USER_REACTIVATE', 'USER_DELETE',
    'MODERATOR_CREATE', 'MODERATOR_REVOKE',
    'PROVIDER_DEACTIVATE', 'PROVIDER_REACTIVATE',
    'PASSWORD_RESET', 'CONTENT_DELETE', 'REPORT_HANDLE',
    'BOOKING_CANCEL_ADMIN', 'SETTINGS_CHANGE'
  ], index: true })
  action: string;

  @Prop({ type: Types.ObjectId, index: true })
  targetId?: Types.ObjectId;

  @Prop()
  targetType?: string;

  @Prop({ type: Object })
  details?: Record<string, unknown>;

  @Prop()
  ipAddress?: string;

  @Prop()
  userAgent?: string;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

// Index for efficient querying by admin and time range
AuditLogSchema.index({ adminId: 1, createdAt: -1 });
AuditLogSchema.index({ targetId: 1, targetType: 1 });
AuditLogSchema.index({ action: 1, createdAt: -1 });