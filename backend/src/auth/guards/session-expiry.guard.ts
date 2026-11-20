import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../../users/schemas/user.schema';

@Injectable()
export class SessionExpiryGuard implements CanActivate {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.sub) {
      return true; // Let JwtAuthGuard handle missing user
    }

    // Only check for non-admin/moderator roles (admins/moderators may have longer sessions)
    if (user.role === 'admin' || user.role === 'airline_moderator' || user.role === 'hotel_moderator') {
      return true;
    }

    const userDoc = await this.userModel.findById(user.sub).exec();
    if (!userDoc) {
      throw new UnauthorizedException('User not found');
    }

    if (userDoc.lastActivityAt) {
      const inactiveMs = Date.now() - userDoc.lastActivityAt.getTime();
      const thirtyMinutesMs = 30 * 60 * 1000;
      if (inactiveMs > thirtyMinutesMs) {
        throw new UnauthorizedException('Session expired due to inactivity. Please log in again.');
      }
    }

    // Update last activity timestamp
    await this.userModel.findByIdAndUpdate(user.sub, { lastActivityAt: new Date() }).exec();

    return true;
  }
}