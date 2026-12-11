import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { UserRole } from '../../users/schemas/user.schema';
import { User, UserDocument } from '../../users/schemas/user.schema';

@Injectable()
export class ModeratorBookingScopeGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Skip for public routes
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return true; // Let JwtAuthGuard handle missing user
    }

    // Only enforce for moderators
    if (user.role !== UserRole.AIRLINE_MODERATOR && user.role !== UserRole.HOTEL_MODERATOR) {
      return true; // Admins and users pass through
    }

    // Fetch user from DB to get assigned provider IDs
    const userDoc = await this.userModel.findById(user.sub).exec();
    if (!userDoc) {
      throw new ForbiddenException('User not found');
    }

    // Attach scope info to request for controllers to use
    request.moderatorScope = {
      assignedAirlineId: userDoc.assignedAirlineId?.toString() || null,
      assignedHotelId: userDoc.assignedHotelId?.toString() || null,
      role: userDoc.role,
    };

    return true;
  }
}