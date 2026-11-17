import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { User, UserDocument, UserRole, UserStatus } from '../users/schemas/user.schema';
import { ModeratorAssignment, ModeratorAssignmentDocument, ProviderType } from './schemas/moderator-assignment.schema';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { UpdateAccountStatusDto } from './dto/update-account-status.dto';
import { AdminResetPasswordDto } from './dto/reset-password.dto';
import { BookingSummary, ContentReport } from './interfaces/admin-resources.interface';
import { IBookingAdminProvider } from './interfaces/booking-admin.interface';
import { IReportAdminProvider } from './interfaces/report-admin.interface';
import { AuditLogService } from './audit-log.service';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(ModeratorAssignment.name) private moderatorAssignmentModel: Model<ModeratorAssignmentDocument>,
    private configService: ConfigService,
    private auditLogService: AuditLogService,
  ) {}

  private flightBookingProvider?: IBookingAdminProvider;
  private hotelBookingProvider?: IBookingAdminProvider;
  private reportProvider?: IReportAdminProvider;

  // Called by Member 3 (Flights) and Member 4 (Hotels) when their modules are ready
  registerBookingProvider(provider: IBookingAdminProvider) {
    if (provider.providerType === 'FLIGHT') {
      this.flightBookingProvider = provider;
    } else {
      this.hotelBookingProvider = provider;
    }
  }

  // Called by Member 6 (Blog/Community) when their module is ready
  registerReportProvider(provider: IReportAdminProvider) {
    this.reportProvider = provider;
  }

  async createModerator(createModeratorDto: CreateModeratorDto): Promise<UserDocument> {
    const { email, password, firstName, lastName, providerType, providerId } = createModeratorDto;

    // Check if user already exists
    const existingUser = await this.userModel.findOne({ email: email.toLowerCase() }).exec();
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Validate providerId format
    if (!Types.ObjectId.isValid(providerId)) {
      throw new BadRequestException('Invalid provider ID');
    }

    // Determine role based on provider type
    const role = providerType === ProviderType.AIRLINE ? UserRole.AIRLINE_MODERATOR : UserRole.HOTEL_MODERATOR;

    // Create user
    const user = new this.userModel({
      email: email.toLowerCase(),
      passwordHash: password, // Will be hashed by pre-save hook
      firstName,
      lastName,
      role,
      status: UserStatus.ACTIVE,
      emailVerified: true, // Admin-created accounts are pre-verified
    });

    const savedUser = await user.save();

    // Create moderator assignment
    const assignment = new this.moderatorAssignmentModel({
      userId: savedUser._id,
      providerType,
      providerId: new Types.ObjectId(providerId),
      isActive: true,
      assignedAt: new Date(),
    });

    await assignment.save();

    // Update user with assigned provider reference
    if (providerType === ProviderType.AIRLINE) {
      savedUser.assignedAirlineId = new Types.ObjectId(providerId);
    } else {
      savedUser.assignedHotelId = new Types.ObjectId(providerId);
    }
    await savedUser.save();

    // Log action
    // In a real request, you'd pass admin info. For now we use the system/logic info.
    // We'll need to pass admin info to this service method to log correctly.

    return savedUser;
  }

  async findAllAccounts(page = 1, limit = 20, role?: UserRole, status?: UserStatus): Promise<{ users: UserDocument[]; total: number; page: number; limit: number }> {
    const filter: Record<string, unknown> = {};
    if (role) filter.role = role;
    if (status) filter.status = status;

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      this.userModel.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);
    return { users, total, page, limit };
  }

  async updateAccountStatus(userId: string, updateAccountStatusDto: UpdateAccountStatusDto, adminId: string): Promise<UserDocument> {
    if (userId === adminId) {
      throw new BadRequestException('Cannot change your own account status');
    }

    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Prevent demoting the last admin
    if (user.role === UserRole.ADMIN && updateAccountStatusDto.status !== UserStatus.ACTIVE) {
      const adminCount = await this.userModel.countDocuments({ role: UserRole.ADMIN, status: UserStatus.ACTIVE }).exec();
      if (adminCount <= 1) {
        throw new BadRequestException('Cannot deactivate/suspend the last active admin');
      }
    }

    user.status = updateAccountStatusDto.status;
    return user.save();
  }

  async updateProviderStatus(providerType: ProviderType, providerId: string, isActive: boolean): Promise<void> {
    if (!Types.ObjectId.isValid(providerId)) {
      throw new BadRequestException('Invalid provider ID');
    }

    // Update all moderator assignments for this provider
    await this.moderatorAssignmentModel.updateMany(
      { providerType, providerId: new Types.ObjectId(providerId) },
      { isActive, revokedAt: isActive ? null : new Date() },
    ).exec();

    // Note: In a full implementation, you would also update the Airline/Hotel document
    // and send in-app notifications to affected moderators and users with bookings.
  }

  async adminResetPassword(userId: string, resetPasswordDto: AdminResetPasswordDto): Promise<void> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.passwordHash = resetPasswordDto.newPassword; // Will be hashed by pre-save hook
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();
  }

  async getModeratorAssignments(userId?: string): Promise<ModeratorAssignmentDocument[]> {
    const filter: Record<string, unknown> = { isActive: true };
    if (userId) filter.userId = new Types.ObjectId(userId);
    return this.moderatorAssignmentModel.find(filter).populate('userId', 'email firstName lastName').exec();
  }

  async revokeModeratorAssignment(assignmentId: string): Promise<void> {
    const assignment = await this.moderatorAssignmentModel.findById(assignmentId).exec();
    if (!assignment) {
      throw new NotFoundException('Moderator assignment not found');
    }

    assignment.isActive = false;
    assignment.revokedAt = new Date();
    await assignment.save();

    // Update user's assigned provider reference
    const user = await this.userModel.findById(assignment.userId).exec();
    if (user) {
      if (assignment.providerType === ProviderType.AIRLINE) {
        user.assignedAirlineId = null;
      } else {
        user.assignedHotelId = null;
      }
      // If user has no other active assignments, revert to regular user
      const activeAssignments = await this.moderatorAssignmentModel.countDocuments({
        userId: assignment.userId,
        isActive: true,
      }).exec();
      if (activeAssignments === 0) {
        user.role = UserRole.USER;
      }
      await user.save();
    }
  }

  async getAllBookings(page = 1, limit = 20): Promise<{ bookings: BookingSummary[]; total: number }> {
    const results = await Promise.all([
      this.flightBookingProvider?.findAllForAdmin(page, limit) ?? { bookings: [], total: 0 },
      this.hotelBookingProvider?.findAllForAdmin(page, limit) ?? { bookings: [], total: 0 },
    ]);

    const allBookings = [...results[0].bookings, ...results[1].bookings];
    const total = results[0].total + results[1].total;

    // Sort by creation date (newest first) - assuming BookingSummary has createdAt
    allBookings.sort((a, b) => new Date(b['createdAt']).getTime() - new Date(a['createdAt']).getTime());

    // Apply pagination on merged results
    const start = (page - 1) * limit;
    const paginated = allBookings.slice(start, start + limit);

    return { bookings: paginated, total };
  }

  async getReports(page = 1, limit = 20): Promise<{ reports: ContentReport[]; total: number }> {
    if (!this.reportProvider) {
      return { reports: [], total: 0 };
    }
    return this.reportProvider.findAllReportsForAdmin(page, limit);
  }

  async handleReport(reportId: string, action: 'DISMISS' | 'HIDE' | 'DELETE'): Promise<void> {
    if (!this.reportProvider) {
      throw new NotFoundException('Report provider not available');
    }
    return this.reportProvider.handleReportAction(reportId, action);
  }

  async deleteContent(contentType: string, contentId: string): Promise<void> {
    if (!this.reportProvider) {
      throw new NotFoundException('Report provider not available');
    }
    return this.reportProvider.deleteContent(contentType, contentId);
  }
}