import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Notification, NotificationDocument } from './schemas/notification.schema';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly notifications: Model<NotificationDocument>,
  ) {}

  create(userId: Types.ObjectId, title: string, message: string, data?: Record<string, unknown>) {
    return this.notifications.create({ userId, title, message, data });
  }

  listForUser(userId: string) {
    return this.notifications
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }
}
