import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { UserRole } from '../../users/schemas/user.schema';
import { User, UserDocument } from '../../users/schemas/user.schema';

@Injectable()
export class MustChangePasswordGuard implements CanActivate {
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

    // Skip for change-password endpoint (allow access to change password)
    const handler = context.getHandler();
    const isChangePasswordEndpoint =
      handler && handler.name === 'changePassword';

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return true; // Let JwtAuthGuard handle missing user
    }

    // Only enforce for moderators
    if (user.role !== UserRole.AIRLINE_MODERATOR && user.role !== UserRole.HOTEL_MODERATOR) {
      return true;
    }

    // Allow access to change-password endpoint
    if (isChangePasswordEndpoint) {
      return true;
    }

    // Fetch user from DB to check mustChangePassword flag
    const userDoc = await this.userModel.findById(user.sub).exec();
    if (!userDoc) {
      throw new ForbiddenException('User not found');
    }

    if (userDoc.mustChangePassword) {
      throw new ForbiddenException('You must change your password before accessing this resource');
    }

    return true;
  }
}