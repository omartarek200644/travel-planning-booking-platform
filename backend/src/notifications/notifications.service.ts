
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  Notification,
  NotificationDocument,
  NotificationType,
} from './schemas/notification.schema';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private notificationModel: Model<NotificationDocument>,
  ) {}

  private validateUserId(userId: string | Types.ObjectId): void {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }
  }

  async create(params: {
    userId: string | Types.ObjectId;
    type: NotificationType;
    title: string;
    message: string;
    data?: Record<string, unknown>;
  }): Promise<NotificationDocument> {
    this.validateUserId(params.userId);

    if (!params.title?.trim() || !params.message?.trim()) {
      throw new BadRequestException(
        'Notification title and message are required',
      );
    }

    const notification = new this.notificationModel({
      userId: new Types.ObjectId(params.userId),
      type: params.type,
      title: params.title.trim(),
      message: params.message.trim(),
      data: params.data,
      isRead: false,
      readAt: null,
    });

    return notification.save();
  }

  async findAllForUser(
    userId: string | Types.ObjectId,
    page = 1,
    limit = 20,
    unreadOnly = false,
  ): Promise<{
    notifications: NotificationDocument[];
    total: number;
    page: number;
    limit: number;
  }> {
    this.validateUserId(userId);

    page = Math.max(1, Number(page) || 1);
    limit = Math.min(50, Math.max(1, Number(limit) || 20));

    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
    };

    if (unreadOnly) {
      filter.isRead = false;
    }

    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      this.notificationModel
        .find(filter)
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .exec(),

      this.notificationModel.countDocuments(filter).exec(),
    ]);

    return {
      notifications,
      total,
      page,
      limit,
    };
  }

  async getUnreadCount(
    userId: string | Types.ObjectId,
  ): Promise<number> {
    this.validateUserId(userId);

    return this.notificationModel
      .countDocuments({
        userId: new Types.ObjectId(userId),
        isRead: false,
      })
      .exec();
  }

  async markAsRead(
    userId: string | Types.ObjectId,
    notificationId: string,
  ): Promise<NotificationDocument> {
    this.validateUserId(userId);

    if (!Types.ObjectId.isValid(notificationId)) {
      throw new NotFoundException('Notification not found');
    }

    const notification = await this.notificationModel
      .findOne({
        _id: new Types.ObjectId(notificationId),
        userId: new Types.ObjectId(userId),
      })
      .exec();

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    return notification;
  }

  async markAllAsRead(
    userId: string | Types.ObjectId,
  ): Promise<void> {
    this.validateUserId(userId);

    await this.notificationModel
      .updateMany(
        {
          userId: new Types.ObjectId(userId),
          isRead: false,
        },
        {
          $set: {
            isRead: true,
            readAt: new Date(),
          },
        },
      )
      .exec();
  }

  async notifyBookingConfirmed(
    userId: string,
    bookingRef: string,
    type: 'flight' | 'hotel',
    details: Record<string, unknown>,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: `${type.charAt(0).toUpperCase() + type.slice(1)} booking confirmed`,
      message: `Your ${type} booking (${bookingRef}) has been confirmed.`,
      data: { bookingRef, bookingType: type, ...details },
    });
  }

  async notifyBookingCancelled(
    userId: string,
    bookingRef: string,
    type: 'flight' | 'hotel',
    refundAmount?: number,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.BOOKING_CANCELLED,
      title: `${type.charAt(0).toUpperCase() + type.slice(1)} booking cancelled`,
      message: `Your ${type} booking (${bookingRef}) has been cancelled.${refundAmount ? ` Refund: ${refundAmount}` : ''}`,
      data: { bookingRef, bookingType: type, refundAmount },
    });
  }

  async notifyRefundIssued(
    userId: string,
    bookingRef: string,
    amount: number,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.REFUND_ISSUED,
      title: 'Refund processed',
      message: `A refund of ${amount} has been issued for booking ${bookingRef}.`,
      data: { bookingRef, amount },
    });
  }

  async notifyFlightScheduleChange(
    userId: string,
    flightNumber: string,
    oldTime: Date,
    newTime: Date,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.FLIGHT_SCHEDULE_CHANGE,
      title: 'Flight schedule changed',
      message: `Your flight ${flightNumber} has been rescheduled.`,
      data: {
        flightNumber,
        oldDeparture: oldTime,
        newDeparture: newTime,
      },
    });
  }

  async notifyAccountSuspended(
    userId: string,
    reason?: string,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.ACCOUNT_SUSPENDED,
      title: 'Account suspended',
      message: `Your account has been suspended.${reason ? ` Reason: ${reason}` : ''}`,
      data: { reason },
    });
  }

  async notifyProviderDeactivated(
    userId: string,
    providerType: 'airline' | 'hotel',
    providerName: string,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.PROVIDER_DEACTIVATED,
      title: `${providerType.charAt(0).toUpperCase() + providerType.slice(1)} deactivated`,
      message: `The ${providerType} ${providerName} has been deactivated. Your existing bookings remain valid.`,
      data: { providerType, providerName },
    });
  }

  async notifyProviderReactivated(
    userId: string,
    providerType: 'airline' | 'hotel',
    providerName: string,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.PROVIDER_REACTIVATED,
      title: `${providerType.charAt(0).toUpperCase() + providerType.slice(1)} reactivated`,
      message: `The ${providerType} ${providerName} has been reactivated.`,
      data: { providerType, providerName },
    });
  }
}
