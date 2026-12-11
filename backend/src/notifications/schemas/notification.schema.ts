
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type NotificationDocument = Notification & Document;

export enum NotificationType {
  BOOKING_CONFIRMED = 'booking_confirmed',
  BOOKING_CANCELLED = 'booking_cancelled',
  REFUND_ISSUED = 'refund_issued',
  FLIGHT_SCHEDULE_CHANGE = 'flight_schedule_change',
  ACCOUNT_SUSPENDED = 'account_suspended',
  PROVIDER_DEACTIVATED = 'provider_deactivated',
  PROVIDER_REACTIVATED = 'provider_reactivated',

  // Blog notifications
  BLOG_POST_LIKED = 'blog_post_liked',
  BLOG_POST_COMMENTED = 'blog_post_commented',
}

@Schema({ timestamps: true, versionKey: false })
export class Notification {
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: Types.ObjectId;

  @Prop({
    type: String,
    enum: NotificationType,
    required: true,
  })
  type: NotificationType;

  @Prop({
    required: true,
    trim: true,
    minlength: 1,
  })
  title: string;

  @Prop({
    required: true,
    trim: true,
    minlength: 1,
  })
  message: string;

  @Prop({ type: Object })
  data?: Record<string, unknown>;

  @Prop({ default: false })
  isRead: boolean;

  @Prop({ type: Date, default: null })
  readAt: Date | null;
}

export const NotificationSchema =
  SchemaFactory.createForClass(Notification);

NotificationSchema.index({
  userId: 1,
  isRead: 1,
  createdAt: -1,
});
