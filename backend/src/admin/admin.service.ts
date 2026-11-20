
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import {
  User,
  UserDocument,
  UserRole,
  UserStatus,
} from '../users/schemas/user.schema';
import {
  ModeratorAssignment,
  ModeratorAssignmentDocument,
  ProviderType,
} from './schemas/moderator-assignment.schema';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { UpdateAccountStatusDto } from './dto/update-account-status.dto';
import { AdminResetPasswordDto } from './dto/reset-password.dto';
import {
  BookingSummary,
  ContentReport,
} from './interfaces/admin-resources.interface';
import { IBookingAdminProvider } from './interfaces/booking-admin.interface';
import { IReportAdminProvider } from './interfaces/report-admin.interface';
import { AuditLogService } from './audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,

    @InjectModel(ModeratorAssignment.name)
    private moderatorAssignmentModel: Model<ModeratorAssignmentDocument>,

    private configService: ConfigService,
    private auditLogService: AuditLogService,
    private notificationsService: NotificationsService,
  ) {}

  private flightBookingProvider?: IBookingAdminProvider;
  private hotelBookingProvider?: IBookingAdminProvider;
  private reportProvider?: IReportAdminProvider;

  registerBookingProvider(provider: IBookingAdminProvider) {
    if (provider.providerType === 'FLIGHT') {
      this.flightBookingProvider = provider;
    } else {
      this.hotelBookingProvider = provider;
    }
  }

  registerReportProvider(provider: IReportAdminProvider) {
    this.reportProvider = provider;
  }

  async createModerator(
    createModeratorDto: CreateModeratorDto,
    adminId: string,
  ): Promise<UserDocument> {
    const {
      email,
      password,
      firstName,
      lastName,
      providerType,
      providerId,
    } = createModeratorDto;

    const admin = await this.userModel.findById(adminId).exec();

    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new NotFoundException('Administrator not found');
    }

    const existingUser = await this.userModel
      .findOne({ email: email.toLowerCase() })
      .exec();

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    if (!Types.ObjectId.isValid(providerId)) {
      throw new BadRequestException('Invalid provider ID');
    }

    const role =
      providerType === ProviderType.AIRLINE
        ? UserRole.AIRLINE_MODERATOR
        : UserRole.HOTEL_MODERATOR;

    const user = new this.userModel({
      email: email.toLowerCase(),
      passwordHash: password,
      firstName,
      lastName,
      role,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      mustChangePassword: true, // ACC-13: Moderator must change password on first login
    });

    // Password hashing is handled by the User schema pre-save hook.
    const savedUser = await user.save();

    const assignment = new this.moderatorAssignmentModel({
      userId: savedUser._id,
      providerType,
      providerId: new Types.ObjectId(providerId),
      isActive: true,
      assignedAt: new Date(),
    });

    await assignment.save();

    if (providerType === ProviderType.AIRLINE) {
      savedUser.assignedAirlineId = new Types.ObjectId(providerId);
    } else {
      savedUser.assignedHotelId = new Types.ObjectId(providerId);
    }

    await savedUser.save();

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action: 'MODERATOR_CREATE',
      targetId: savedUser._id.toString(),
      targetType: 'User',
      details: {
        moderatorEmail: savedUser.email,
        moderatorRole: savedUser.role,
        providerType,
        providerId,
      },
    });

    return savedUser;
  }

  async findAllAccounts(
    page = 1,
    limit = 20,
    role?: UserRole,
    status?: UserStatus,
  ): Promise<{
    users: UserDocument[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter: Record<string, unknown> = {};

    if (role) filter.role = role;
    if (status) filter.status = status;

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      this.userModel
        .find(filter)
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);

    return { users, total, page, limit };
  }

  async updateAccountStatus(
    userId: string,
    updateAccountStatusDto: UpdateAccountStatusDto,
    adminId: string,
  ): Promise<UserDocument> {
    if (userId === adminId) {
      throw new BadRequestException(
        'Cannot change your own account status',
      );
    }

    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const admin = await this.userModel.findById(adminId).exec();

    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new NotFoundException('Administrator not found');
    }

    const user = await this.userModel.findById(userId).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (
      user.role === UserRole.ADMIN &&
      updateAccountStatusDto.status !== UserStatus.ACTIVE
    ) {
      const adminCount = await this.userModel
        .countDocuments({
          role: UserRole.ADMIN,
          status: UserStatus.ACTIVE,
        })
        .exec();

      if (adminCount <= 1) {
        throw new BadRequestException(
          'Cannot deactivate/suspend the last active admin',
        );
      }
    }

    const previousStatus = user.status;

    user.status = updateAccountStatusDto.status;

    const savedUser = await user.save();

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action:
        updateAccountStatusDto.status === UserStatus.ACTIVE
          ? 'USER_REACTIVATE'
          : 'USER_SUSPEND',
      targetId: userId,
      targetType: 'User',
      details: {
        previousStatus,
        newStatus: updateAccountStatusDto.status,
      },
    });

    return savedUser;
  }

  async updateProviderStatus(
    providerType: ProviderType,
    providerId: string,
    isActive: boolean,
    adminId?: string,
    adminEmail?: string,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new BadRequestException('Invalid provider ID');
    }

    const action = isActive ? 'PROVIDER_REACTIVATE' : 'PROVIDER_DEACTIVATE';
    const notificationType = isActive ? NotificationType.PROVIDER_REACTIVATED : NotificationType.PROVIDER_DEACTIVATED;

    await this.moderatorAssignmentModel
      .updateMany(
        {
          providerType,
          providerId: new Types.ObjectId(providerId),
        },
        {
          isActive,
          revokedAt: isActive ? null : new Date(),
        },
      )
      .exec();

    // ACC-15 / GEN-01: Notify affected parties (moderators of this provider)
    const assignments = await this.moderatorAssignmentModel
      .find({ providerType, providerId: new Types.ObjectId(providerId), isActive: true })
      .exec();

    for (const assignment of assignments) {
      const moderator = await this.userModel.findById(assignment.userId).exec();
      if (moderator) {
        await this.notificationsService.notifyProviderDeactivated(
          moderator._id.toString(),
          providerType === ProviderType.AIRLINE ? 'airline' : 'hotel',
          providerId, // Ideally fetch provider name
        );
      }
    }

    // GEN-07: Audit log
    if (adminId && adminEmail) {
      await this.auditLogService.logAction({
        adminId,
        adminEmail,
        action,
        targetId: providerId,
        targetType: providerType,
        details: { isActive },
      });
    }

    // Actual airline/hotel activation still requires
    // integration with the relevant provider modules.
  }

  async adminResetPassword(
    userId: string,
    resetPasswordDto: AdminResetPasswordDto,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const user = await this.userModel.findById(userId).exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Password hashing is handled by the User schema pre-save hook.
    user.passwordHash = resetPasswordDto.newPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;

    await user.save();
  }

  async getModeratorAssignments(
    userId?: string,
  ): Promise<ModeratorAssignmentDocument[]> {
    const filter: Record<string, unknown> = { isActive: true };

    if (userId) {
      if (!Types.ObjectId.isValid(userId)) {
        throw new BadRequestException('Invalid user ID');
      }
      filter.userId = new Types.ObjectId(userId);
    }

    return this.moderatorAssignmentModel
      .find(filter)
      .populate('userId', 'email firstName lastName')
      .exec();
  }

  async revokeModeratorAssignment(
    assignmentId: string,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(assignmentId)) {
      throw new BadRequestException('Invalid assignment ID');
    }

    const assignment = await this.moderatorAssignmentModel
      .findById(assignmentId)
      .exec();

    if (!assignment) {
      throw new NotFoundException(
        'Moderator assignment not found',
      );
    }

    assignment.isActive = false;
    assignment.revokedAt = new Date();

    await assignment.save();

    const user = await this.userModel
      .findById(assignment.userId)
      .exec();

    if (user) {
      if (assignment.providerType === ProviderType.AIRLINE) {
        user.assignedAirlineId = null;
      } else {
        user.assignedHotelId = null;
      }

      const activeAssignments = await this.moderatorAssignmentModel
        .countDocuments({
          userId: assignment.userId,
          isActive: true,
        })
        .exec();

      if (activeAssignments === 0) {
        user.role = UserRole.USER;
      }

      await user.save();
    }
  }

  async getAllBookings(
    page = 1,
    limit = 10,
    type?: 'flight' | 'hotel',
    status?: string,
    dateFrom?: string,
    dateTo?: string,
  ): Promise<{ bookings: BookingSummary[]; total: number }> {
    const results = await Promise.all([
      (!type || type === 'flight')
        ? this.flightBookingProvider?.findAllForAdmin(page, limit, status, dateFrom, dateTo) ?? { bookings: [], total: 0 }
        : { bookings: [], total: 0 },
      (!type || type === 'hotel')
        ? this.hotelBookingProvider?.findAllForAdmin(page, limit, status, dateFrom, dateTo) ?? { bookings: [], total: 0 }
        : { bookings: [], total: 0 },
    ]);

    const allBookings = [
      ...results[0].bookings,
      ...results[1].bookings,
    ];

    const total = results[0].total + results[1].total;

    allBookings.sort(
      (a, b) =>
        new Date(b['createdAt']).getTime() -
        new Date(a['createdAt']).getTime(),
    );

    const start = (page - 1) * limit;
    const paginated = allBookings.slice(start, start + limit);

    return { bookings: paginated, total };
  }

  async getReports(
    page = 1,
    limit = 20,
  ): Promise<{ reports: ContentReport[]; total: number }> {
    if (!this.reportProvider) {
      return { reports: [], total: 0 };
    }

    return this.reportProvider.findAllReportsForAdmin(page, limit);
  }

  async handleReport(
    reportId: string,
    action: 'DISMISS' | 'HIDE' | 'DELETE',
  ): Promise<void> {
    if (!this.reportProvider) {
      throw new NotFoundException('Report provider not available');
    }

    return this.reportProvider.handleReportAction(reportId, action);
  }

  async deleteContent(
    contentType: string,
    contentId: string,
  ): Promise<void> {
    if (!this.reportProvider) {
      throw new NotFoundException('Report provider not available');
    }

    return this.reportProvider.deleteContent(contentType, contentId);
  }
}
