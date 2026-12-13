import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';

// Local filter type (this mongoose version does not export FilterQuery).
type FilterQuery<T> = Record<string, any>;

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
import { Hotel } from '../hotels/schemas/hotel.schema';
import { HotelBooking } from '../hotels/schemas/hotel-booking.schema';
import { Airline } from '../airlines/schemas/airline.schema';
import { FlightBooking } from '../flight-bookings/schemas/flight-booking.schema';
import { Flight } from '../flights/schemas/flight.schema';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { UpdateAccountStatusDto } from './dto/update-account-status.dto';
import { AdminResetPasswordDto } from './dto/reset-password.dto';
import { ContentReport } from './interfaces/admin-resources.interface';
import { IBookingAdminProvider } from './interfaces/booking-admin.interface';
import { IReportAdminProvider } from './interfaces/report-admin.interface';
import { AuditLogService } from './audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';

export type AdminBookingRow = {
  id: string;
  type: 'flight' | 'hotel';
  reference: string;
  customer: string;
  provider: string;
  startDate: Date | null;
  endDate: Date | null;
  amount: number;
  status: string;
  createdAt: Date;
};

export type AdminProviderRow = {
  id: string;
  type: ProviderType;
  name: string;
  location: string;
  isActive: boolean;
  // Hotels and airlines: the account that currently manages the provider, or null if unassigned.
  moderator?: { id: string; name: string; email: string } | null;
};

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,

    @InjectModel(ModeratorAssignment.name)
    private moderatorAssignmentModel: Model<ModeratorAssignmentDocument>,

    @InjectModel(Hotel.name)
    private hotelModel: Model<Hotel>,

    @InjectModel(Airline.name)
    private airlineModel: Model<Airline>,

    @InjectModel(HotelBooking.name)
    private hotelBookingModel: Model<HotelBooking>,

    @InjectModel(FlightBooking.name)
    private flightBookingModel: Model<FlightBooking>,

    @InjectModel(Flight.name)
    private flightModel: Model<Flight>,

    private configService: ConfigService,
    private auditLogService: AuditLogService,
    private notificationsService: NotificationsService,
  ) {}

  private reportProvider?: IReportAdminProvider;

  // Kept for compatibility; bookings are now read directly from their collections.
  registerBookingProvider(_provider: IBookingAdminProvider) {}

  registerReportProvider(provider: IReportAdminProvider) {
    this.reportProvider = provider;
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private userLabel(user: Record<string, any> | null | undefined): string {
    if (!user) return '-';
    const name = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
    return name || user.email || '-';
  }

  // Parses the admin's date range. Bookings are filtered by travel dates:
  // flights by departure time, hotel stays by overlap with the range.
  private parseDateRange(dateFrom?: string, dateTo?: string): { from?: Date; to?: Date } {
    const range: { from?: Date; to?: Date } = {};

    if (dateFrom) {
      const from = new Date(dateFrom);
      if (Number.isNaN(from.getTime())) throw new BadRequestException('Invalid dateFrom');
      range.from = from;
    }

    if (dateTo) {
      const to = new Date(dateTo);
      if (Number.isNaN(to.getTime())) throw new BadRequestException('Invalid dateTo');
      // Include the whole end day.
      to.setHours(23, 59, 59, 999);
      range.to = to;
    }

    return range;
  }

  // The Airline schema requires a logo. Until a real logo is uploaded, use a simple code badge.
  private placeholderLogo(code: string): string {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">` +
      `<rect width="120" height="120" rx="16" fill="#e2e8f0"/>` +
      `<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" ` +
      `font-family="Arial" font-size="40" font-weight="bold" fill="#334155">${code}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  private moderatorLabel(user: Record<string, any>): string {
    return `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.email;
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

    // The provider the moderator is linked to must exist.
    if (providerType === ProviderType.HOTEL) {
      const hotel = await this.hotelModel.exists({ _id: providerId }).exec();
      if (!hotel) throw new NotFoundException('Hotel not found');
    } else {
      const airline = await this.airlineModel.exists({ _id: providerId }).exec();
      if (!airline) throw new NotFoundException('Airline not found');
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

    // ACC-13: the moderator is linked to exactly one provider, through the same
    // helpers the assign routes use (they also set Hotel.moderatorId / assignedHotelId).
    if (providerType === ProviderType.AIRLINE) {
      await this.linkAirlineModerator(new Types.ObjectId(providerId), savedUser);
    } else {
      await this.linkHotelModerator(new Types.ObjectId(providerId), savedUser);
    }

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

  // Dropdown source: every airline moderator account.
  async findAirlineModerators(): Promise<{ id: string; name: string; email: string }[]> {
    const users = await this.userModel
      .find({ role: UserRole.AIRLINE_MODERATOR })
      .select('email firstName lastName')
      .sort({ email: 1 })
      .lean()
      .exec();

    return (users as Record<string, any>[]).map((u) => ({
      id: String(u._id),
      name: this.moderatorLabel(u),
      email: u.email,
    }));
  }

  // Dropdown source: every hotel moderator account.
  async findHotelModerators(): Promise<{ id: string; name: string; email: string }[]> {
    const users = await this.userModel
      .find({ role: UserRole.HOTEL_MODERATOR })
      .select('email firstName lastName')
      .sort({ email: 1 })
      .lean()
      .exec();

    return (users as Record<string, any>[]).map((u) => ({
      id: String(u._id),
      name: this.moderatorLabel(u),
      email: u.email,
    }));
  }

  // Validates that the chosen account exists and is an airline moderator.
  private async findAirlineModeratorById(moderatorId: string): Promise<UserDocument> {
    if (!Types.ObjectId.isValid(moderatorId)) {
      throw new BadRequestException('Invalid moderator ID');
    }

    const user = await this.userModel.findById(moderatorId).exec();

    if (!user) {
      throw new NotFoundException('Moderator account not found');
    }

    if (user.role !== UserRole.AIRLINE_MODERATOR) {
      throw new BadRequestException('That account is not an airline moderator');
    }

    return user;
  }

  // Ends this user's active assignment to any other provider of the given type.
  private async releaseOtherAssignments(
    userId: Types.ObjectId,
    providerType: ProviderType,
    keepProviderId: Types.ObjectId,
  ): Promise<void> {
    const others = await this.moderatorAssignmentModel
      .find({
        userId,
        providerType,
        isActive: true,
        providerId: { $ne: keepProviderId },
      })
      .exec();

    for (const assignment of others) {
      assignment.isActive = false;
      assignment.revokedAt = new Date();
      await assignment.save();
    }
  }

  // Makes this user the single active moderator of the airline and unlinks anyone else.
  private async linkAirlineModerator(
    airlineId: Types.ObjectId,
    user: UserDocument,
  ): Promise<void> {
    await this.releaseOtherAssignments(user._id, ProviderType.AIRLINE, airlineId);

    const previous = await this.moderatorAssignmentModel
      .find({
        providerType: ProviderType.AIRLINE,
        providerId: airlineId,
        isActive: true,
      })
      .exec();

    for (const assignment of previous) {
      if (String(assignment.userId) === String(user._id)) continue;

      assignment.isActive = false;
      assignment.revokedAt = new Date();
      await assignment.save();

      const previousUser = await this.userModel.findById(assignment.userId).exec();

      if (previousUser) {
        if (String(previousUser.assignedAirlineId) === String(airlineId)) {
          previousUser.assignedAirlineId = null;
        }

        const remaining = await this.moderatorAssignmentModel
          .countDocuments({ userId: previousUser._id, isActive: true })
          .exec();

        if (remaining === 0) {
          previousUser.role = UserRole.USER;
        }

        await previousUser.save();
      }
    }

    const existing = await this.moderatorAssignmentModel
      .findOne({
        userId: user._id,
        providerType: ProviderType.AIRLINE,
        providerId: airlineId,
        isActive: true,
      })
      .exec();

    if (!existing) {
      await new this.moderatorAssignmentModel({
        userId: user._id,
        providerType: ProviderType.AIRLINE,
        providerId: airlineId,
        isActive: true,
        assignedAt: new Date(),
      }).save();
    }

    user.assignedAirlineId = airlineId;
    await user.save();
  }

  // Makes this user the single moderator of the hotel and unlinks anyone else.
  // Hotel.moderatorId is what the admin hotel list and the hotel dashboard read,
  // so it is set here as well as the assignment record and the user link.
  async linkHotelModerator(hotelId: Types.ObjectId, user: UserDocument): Promise<void> {
    const previous = await this.moderatorAssignmentModel
      .find({
        providerType: ProviderType.HOTEL,
        providerId: hotelId,
        isActive: true,
      })
      .exec();

    for (const assignment of previous) {
      if (String(assignment.userId) === String(user._id)) continue;

      assignment.isActive = false;
      assignment.revokedAt = new Date();
      await assignment.save();

      const previousUser = await this.userModel.findById(assignment.userId).exec();

      if (previousUser) {
        if (String(previousUser.assignedHotelId) === String(hotelId)) {
          previousUser.assignedHotelId = null;
        }

        const remaining = await this.moderatorAssignmentModel
          .countDocuments({ userId: previousUser._id, isActive: true })
          .exec();

        if (remaining === 0) {
          previousUser.role = UserRole.USER;
        }

        await previousUser.save();
      }
    }

    // A moderator manages one hotel only: release any other hotel this account held.
    await this.releaseOtherAssignments(user._id, ProviderType.HOTEL, hotelId);

    await this.hotelModel
      .updateMany(
        { moderatorId: user._id, _id: { $ne: hotelId } },
        { $set: { moderatorId: null } },
      )
      .exec();

    await this.hotelModel
      .updateOne({ _id: hotelId }, { $set: { moderatorId: user._id } })
      .exec();

    const existing = await this.moderatorAssignmentModel
      .findOne({
        userId: user._id,
        providerType: ProviderType.HOTEL,
        providerId: hotelId,
        isActive: true,
      })
      .exec();

    if (!existing) {
      await new this.moderatorAssignmentModel({
        userId: user._id,
        providerType: ProviderType.HOTEL,
        providerId: hotelId,
        isActive: true,
        assignedAt: new Date(),
      }).save();
    }

    if (String(user.assignedHotelId) !== String(hotelId)) {
      user.assignedHotelId = hotelId;
      await user.save();
    }
  }

  // ACC-18: Create an airline profile (optionally with a moderator)
  async createAirline(
    input: { name: string; code: string; moderatorId?: string },
    adminId: string,
  ) {
    const admin = await this.userModel.findById(adminId).exec();

    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new NotFoundException('Administrator not found');
    }

    const name = input.name.trim();
    const code = input.code.trim().toUpperCase();

    const existing = await this.airlineModel.exists({ code }).exec();

    if (existing) {
      throw new ConflictException('An airline with this code already exists');
    }

    // Check the moderator before creating the airline, so a bad choice creates nothing.
    const moderator = input.moderatorId
      ? await this.findAirlineModeratorById(input.moderatorId)
      : null;

    const airline = await this.airlineModel.create({
      name,
      code,
      logoUrl: this.placeholderLogo(code),
    });

    if (moderator) {
      await this.linkAirlineModerator(airline._id as Types.ObjectId, moderator);
    }

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action: 'AIRLINE_CREATE',
      targetId: String(airline._id),
      targetType: 'airline',
      details: {
        name,
        code,
        moderatorEmail: moderator?.email ?? null,
      },
    });

    return airline;
  }

  // Assigns (or changes) the moderator of an existing airline.
  async assignAirlineModerator(
    airlineId: string,
    moderatorId: string,
    adminId: string,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(airlineId)) {
      throw new BadRequestException('Invalid airline ID');
    }

    const admin = await this.userModel.findById(adminId).exec();

    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new NotFoundException('Administrator not found');
    }

    const airlineObjectId = new Types.ObjectId(airlineId);
    const airline = await this.airlineModel.exists({ _id: airlineObjectId }).exec();

    if (!airline) {
      throw new NotFoundException('Airline not found');
    }

    const moderator = await this.findAirlineModeratorById(moderatorId);

    await this.linkAirlineModerator(airlineObjectId, moderator);

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action: 'AIRLINE_MODERATOR_ASSIGN',
      targetId: airlineId,
      targetType: 'airline',
      details: { moderatorEmail: moderator.email },
    });
  }

  async findAllAccounts(
    page = 1,
    limit = 20,
    role?: UserRole,
    status?: UserStatus,
    search?: string,
  ): Promise<{
    users: UserDocument[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter: Record<string, unknown> = {};

    if (role) filter.role = role;
    if (status) filter.status = status;

    // ACC-14: search by name or email
    if (search?.trim()) {
      const pattern = { $regex: this.escapeRegex(search.trim()), $options: 'i' };
      filter.$or = [
        { email: pattern },
        { firstName: pattern },
        { lastName: pattern },
      ];
    }

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      this.userModel
        .find(filter as FilterQuery<UserDocument>)
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .exec(),
      this.userModel.countDocuments(filter as FilterQuery<UserDocument>).exec(),
    ]);

    return { users, total, page, limit };
  }

  async findProviders(
    type: ProviderType,
    search?: string,
    page = 1,
    limit = 10,
  ): Promise<{ providers: AdminProviderRow[]; total: number; page: number; limit: number }> {
    const filter: Record<string, unknown> = {};

    if (search?.trim()) {
      filter.name = { $regex: this.escapeRegex(search.trim()), $options: 'i' };
    }

    const skip = (page - 1) * limit;

    if (type === ProviderType.HOTEL) {
      const [docs, total] = await Promise.all([
        this.hotelModel
          .find(filter as FilterQuery<Hotel>)
          .sort({ name: 1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),
        this.hotelModel.countDocuments(filter as FilterQuery<Hotel>).exec(),
      ]);

      // Look up the moderator each hotel is actually assigned to (Hotel.moderatorId).
      const hotelDocs = docs as Record<string, any>[];
      const moderatorIds = hotelDocs
        .map((h) => h.moderatorId)
        .filter(Boolean);

      const moderators = moderatorIds.length
        ? await this.userModel
            .find({ _id: { $in: moderatorIds } })
            .select('email firstName lastName')
            .lean()
            .exec()
        : [];

      const moderatorById = new Map(
        (moderators as Record<string, any>[]).map((m) => [String(m._id), m]),
      );

      const providers = hotelDocs.map((h) => {
        const mod = h.moderatorId
          ? moderatorById.get(String(h.moderatorId))
          : undefined;

        return {
          id: String(h._id),
          type,
          name: h.name,
          location: [h.city, h.country].filter(Boolean).join(', '),
          isActive: h.isActive !== false,
          moderator: mod
            ? {
                id: String(mod._id),
                name: this.moderatorLabel(mod),
                email: mod.email,
              }
            : null,
        };
      });

      return { providers, total, page, limit };
    }

    const [docs, total] = await Promise.all([
      this.airlineModel
        .find(filter as FilterQuery<Airline>)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.airlineModel.countDocuments(filter as FilterQuery<Airline>).exec(),
    ]);

    const airlineDocs = docs as Record<string, any>[];
    const airlineIds = airlineDocs.map((a) => a._id);

    // 1) Active moderator assignment records (ModeratorAssignment, providerType airline).
    const assignments = airlineIds.length
      ? ((await this.moderatorAssignmentModel
          .find({
            providerType: ProviderType.AIRLINE,
            providerId: { $in: airlineIds },
            isActive: true,
          })
          .populate('userId', 'email firstName lastName')
          .lean()
          .exec()) as any[])
      : [];

    const moderatorByAirline = new Map<string, Record<string, any>>();
    for (const a of assignments) {
      if (a.userId && typeof a.userId === 'object') {
        moderatorByAirline.set(String(a.providerId), a.userId);
      }
    }

    // 2) Fallback: users whose assignedAirlineId points at the airline.
    const unmatchedIds = airlineIds.filter(
      (id) => !moderatorByAirline.has(String(id)),
    );

    if (unmatchedIds.length) {
      const linkedUsers = (await this.userModel
        .find({ assignedAirlineId: { $in: unmatchedIds } })
        .select('email firstName lastName assignedAirlineId')
        .lean()
        .exec()) as Record<string, any>[];

      for (const u of linkedUsers) {
        const key = String(u.assignedAirlineId);
        if (!moderatorByAirline.has(key)) {
          moderatorByAirline.set(key, u);
        }
      }
    }

    const providers = airlineDocs.map((a) => {
      const mod = moderatorByAirline.get(String(a._id));

      return {
        id: String(a._id),
        type,
        name: a.name,
        location: a.code ?? '',
        isActive: a.isActive !== false,
        moderator: mod
          ? {
              id: String(mod._id),
              name: this.moderatorLabel(mod),
              email: mod.email,
            }
          : null,
      };
    });

    return { providers, total, page, limit };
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

    // ACC-15 / ACC-16: tell the user their account was suspended.
    if (updateAccountStatusDto.status !== UserStatus.ACTIVE) {
      await this.notificationsService.notifyAccountSuspended(userId);
    }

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

    const providerObjectId = new Types.ObjectId(providerId);

    // ACC-15: the provider itself is hidden from search and cannot be booked when inactive.
    if (providerType === ProviderType.HOTEL) {
      const result = await this.hotelModel
        .updateOne({ _id: providerObjectId }, { $set: { isActive } })
        .exec();
      if (result.matchedCount === 0) throw new NotFoundException('Hotel not found');
    } else {
      const result = await this.airlineModel
        .updateOne({ _id: providerObjectId }, { $set: { isActive } })
        .exec();
      if (result.matchedCount === 0) throw new NotFoundException('Airline not found');
    }

    const action = isActive ? 'PROVIDER_REACTIVATE' : 'PROVIDER_DEACTIVATE';

    // ACC-15 / GEN-01: Notify affected parties (moderators of this provider)
    const assignments = await this.moderatorAssignmentModel
      .find({ providerType, providerId: providerObjectId, isActive: true })
      .exec();

    for (const assignment of assignments) {
      const moderator = await this.userModel.findById(assignment.userId).exec();
      if (moderator) {
        await this.notificationsService.notifyProviderDeactivated(
          moderator._id.toString(),
          providerType === ProviderType.AIRLINE ? 'airline' : 'hotel',
          providerId,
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
  }

  async adminResetPassword(
    userId: string,
    resetPasswordDto: AdminResetPasswordDto,
    adminId: string,
  ): Promise<void> {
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

    // Password hashing is handled by the User schema pre-save hook.
    user.passwordHash = resetPasswordDto.newPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    // ACC-07a: the account must set a new password at its next login.
    user.mustChangePassword = true;

    await user.save();

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action: 'USER_PASSWORD_RESET',
      targetId: userId,
      targetType: 'User',
      details: { targetEmail: user.email },
    });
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

  private toFlightRow(b: Record<string, any>): AdminBookingRow {
    return {
      id: String(b._id),
      type: 'flight',
      reference: b.reference ?? 'PENDING',
      customer: this.userLabel(b.userId),
      provider: b.flightId?.flightNumber ?? '-',
      startDate: b.flightId?.departureAt ?? null,
      endDate: b.flightId?.arrivalAt ?? null,
      amount: b.totalPrice ?? 0,
      status: b.status,
      createdAt: b.createdAt,
    };
  }

  private toHotelRow(b: Record<string, any>): AdminBookingRow {
    const hotelName = b.hotelId?.name ?? '-';
    const city = b.hotelId?.city;
    return {
      id: String(b._id),
      type: 'hotel',
      reference: b.bookingReference,
      customer: this.userLabel(b.userId),
      provider: city ? `${hotelName}, ${city}` : hotelName,
      startDate: b.checkInDate,
      endDate: b.checkOutDate,
      amount: b.totalPrice ?? 0,
      status: b.status,
      createdAt: b.createdAt,
    };
  }

  async getAllBookings(
    page = 1,
    limit = 10,
    type?: 'flight' | 'hotel',
    status?: string,
    dateFrom?: string,
    dateTo?: string,
  ): Promise<{ bookings: AdminBookingRow[]; total: number }> {
    const range = this.parseDateRange(dateFrom, dateTo);
    const windowSize = page * limit;
    const rows: AdminBookingRow[] = [];
    let total = 0;

    // Flight statuses are stored in uppercase, hotel statuses in lowercase.
    if (!type || type === 'flight') {
      const filter: Record<string, unknown> = {};
      if (status) filter.status = status.toUpperCase();

      // Date range on the flight's departure time.
      if (range.from || range.to) {
        const departure: Record<string, Date> = {};
        if (range.from) departure.$gte = range.from;
        if (range.to) departure.$lte = range.to;

        const flightIds = await this.flightModel
          .find({ departureTime: departure })
          .distinct('_id')
          .exec();

        filter.flightId = { $in: flightIds };
      }

      const [docs, count] = await Promise.all([
        this.flightBookingModel
          .find(filter as FilterQuery<FlightBooking>)
          .sort({ createdAt: -1 })
          .limit(windowSize)
          .populate('userId', 'email firstName lastName')
          .populate('flightId', 'flightNumber departureAt arrivalAt')
          .lean()
          .exec(),
        this.flightBookingModel
          .countDocuments(filter as FilterQuery<FlightBooking>)
          .exec(),
      ]);

      total += count;
      rows.push(...(docs as Record<string, any>[]).map((b) => this.toFlightRow(b)));
    }

    if (!type || type === 'hotel') {
      const filter: Record<string, unknown> = {};
      if (status) filter.status = status.toLowerCase();

      // A stay matches when it overlaps the range.
      if (range.to) filter.checkInDate = { $lte: range.to };
      if (range.from) filter.checkOutDate = { $gte: range.from };

      const [docs, count] = await Promise.all([
        this.hotelBookingModel
          .find(filter as FilterQuery<HotelBooking>)
          .sort({ createdAt: -1 })
          .limit(windowSize)
          .populate('userId', 'email firstName lastName')
          .populate('hotelId', 'name city')
          .lean()
          .exec(),
        this.hotelBookingModel
          .countDocuments(filter as FilterQuery<HotelBooking>)
          .exec(),
      ]);

      total += count;
      rows.push(...(docs as Record<string, any>[]).map((b) => this.toHotelRow(b)));
    }

    rows.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const start = (page - 1) * limit;

    return { bookings: rows.slice(start, start + limit), total };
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

  private async requireAdmin(adminId: string): Promise<UserDocument> {
    const admin = await this.userModel.findById(adminId).exec();

    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new NotFoundException('Administrator not found');
    }

    return admin;
  }

  // GEN-10: resolve a report by dismissing, hiding or deleting its content (audited)
  async handleReport(
    reportId: string,
    action: 'DISMISS' | 'HIDE' | 'DELETE',
    adminId: string,
  ): Promise<void> {
    if (!this.reportProvider) {
      throw new NotFoundException('Report provider not available');
    }

    const admin = await this.requireAdmin(adminId);
    const target = await this.reportProvider.handleReportAction(reportId, action);

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action: 'REPORT_HANDLE',
      targetId: target?.contentId,
      targetType: target?.contentType,
      details: { reportId, action },
    });
  }

  // GEN-10: hide any content directly, without a report (audited)
  async hideContent(
    contentType: string,
    contentId: string,
    adminId: string,
  ): Promise<void> {
    if (!this.reportProvider) {
      throw new NotFoundException('Report provider not available');
    }

    const admin = await this.requireAdmin(adminId);
    const target = await this.reportProvider.moderateContent(contentType, contentId, 'HIDE');

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action: 'CONTENT_HIDE',
      targetId: target.contentId,
      targetType: target.contentType,
    });
  }

  // GEN-10: delete any content directly (audited)
  async deleteContent(
    contentType: string,
    contentId: string,
    adminId: string,
  ): Promise<void> {
    if (!this.reportProvider) {
      throw new NotFoundException('Report provider not available');
    }

    const admin = await this.requireAdmin(adminId);
    await this.reportProvider.deleteContent(contentType, contentId);

    await this.auditLogService.logAction({
      adminId,
      adminEmail: admin.email,
      action: 'CONTENT_DELETE',
      targetId: contentId,
      targetType: contentType.toUpperCase(),
    });
  }
}