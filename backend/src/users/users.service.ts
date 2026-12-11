import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { User, UserDocument, UserRole, UserStatus } from './schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private configService: ConfigService,
  ) {}

  async create(registerDto: RegisterDto): Promise<UserDocument> {
    const existingUser = await this.userModel.findOne({ email: registerDto.email }).exec();
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const user = new this.userModel({
      ...registerDto,
      passwordHash: registerDto.password, // Will be hashed by pre-save hook
      termsAccepted: registerDto.termsAccepted,
    });

    return user.save();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findById(id: string | Types.ObjectId): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  // Add method to find user by email verification token
  async findByEmailToken(token: string): Promise<UserDocument | null> {
    return this.userModel.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() },
    }).exec();
  }

  async findByIdOrThrow(id: string | Types.ObjectId): Promise<UserDocument> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateProfile(userId: string | Types.ObjectId, updateProfileDto: UpdateProfileDto): Promise<UserDocument> {
    const user = await this.findByIdOrThrow(userId);

    // Check if email is being changed and if it's already taken
    if (updateProfileDto.email && updateProfileDto.email !== user.email) {
      const existingUser = await this.userModel.findOne({ email: updateProfileDto.email.toLowerCase() }).exec();
      if (existingUser) {
        throw new ConflictException('Email already in use');
      }
      user.email = updateProfileDto.email.toLowerCase();
      user.emailVerified = false; // Require re-verification
    }

    if (updateProfileDto.firstName) user.firstName = updateProfileDto.firstName;
    if (updateProfileDto.lastName) user.lastName = updateProfileDto.lastName;
    if (updateProfileDto.phoneNumber) user.phoneNumber = updateProfileDto.phoneNumber;
    if (updateProfileDto.preferences) {
      user.preferences = updateProfileDto.preferences.split(',').map((p) => p.trim()).filter(Boolean);
    }

    return user.save();
  }

  async changePassword(userId: string | Types.ObjectId, changePasswordDto: ChangePasswordDto): Promise<void> {
    if (changePasswordDto.newPassword !== changePasswordDto.confirmPassword) {
      throw new BadRequestException('New passwords do not match');
    }

    const user = await this.findByIdOrThrow(userId);
    const isMatch = await user.comparePassword(changePasswordDto.currentPassword);
    if (!isMatch) {
      throw new BadRequestException('Current password is incorrect');
    }

    user.passwordHash = changePasswordDto.newPassword; // Will be hashed by pre-save hook
    await user.save();
  }

  async deactivateAccount(userId: string | Types.ObjectId): Promise<void> {
    const user = await this.findByIdOrThrow(userId);

    // ACC-12: Check for upcoming Confirmed bookings
    // TODO: Integrate with FlightBookingsService and HotelBookingsService
    // const hasUpcomingBookings = await this.checkUpcomingConfirmedBookings(userId);
    // if (hasUpcomingBookings) {
    //   throw new BadRequestException('Cannot deactivate account with upcoming confirmed bookings');
    // }

    user.status = UserStatus.DEACTIVATED;
    await user.save();
  }

  // ACC-12: Placeholder for checking upcoming confirmed bookings
  // Will be implemented when flight/hotel booking services are available
  private async checkUpcomingConfirmedBookings(userId: string | Types.ObjectId): Promise<boolean> {
    // TODO: Check FlightBooking where userId = userId, status = 'CONFIRMED', flight departure > now
    // TODO: Check HotelBooking where userId = userId, status = 'CONFIRMED', checkIn > now
    return false;
  }

  async updateLastLogin(userId: string | Types.ObjectId): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, { lastLoginAt: new Date() }).exec();
  }

  async updateLastActivity(userId: string | Types.ObjectId): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, { lastActivityAt: new Date() }).exec();
  }

  async setRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const user = await this.findByIdOrThrow(userId);
    await user.setRefreshToken(refreshToken);
  }

  async revokeRefreshToken(userId: string): Promise<void> {
    const user = await this.findByIdOrThrow(userId);
    await user.revokeRefreshToken();
  }

  async incrementFailedLogin(userId: string | Types.ObjectId): Promise<void> {
    const user = await this.findById(userId);
    if (user) {
      await user.incrementFailedLogin();
    }
  }

  async resetFailedLogin(userId: string | Types.ObjectId): Promise<void> {
    const user = await this.findById(userId);
    if (user) {
      await user.resetFailedLogin();
    }
  }

  async setPasswordResetToken(userId: string | Types.ObjectId, token: string, expires: Date): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, {
      passwordResetToken: token,
      passwordResetExpires: expires,
    }).exec();
  }

  async findByPasswordResetToken(token: string): Promise<UserDocument | null> {
    return this.userModel.findOne({
      passwordResetToken: token,
      passwordResetExpires: { $gt: new Date() },
    }).exec();
  }

  async clearPasswordResetToken(userId: string | Types.ObjectId): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, {
      passwordResetToken: null,
      passwordResetExpires: null,
    }).exec();
  }

  async adminResetPassword(userId: string | Types.ObjectId, newPassword: string): Promise<void> {
    const user = await this.findByIdOrThrow(userId);
    user.passwordHash = newPassword; // Will be hashed by pre-save hook
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();
  }

  async adminUpdateStatus(userId: string | Types.ObjectId, status: UserStatus): Promise<UserDocument> {
    const user = await this.findByIdOrThrow(userId);
    user.status = status;
    return user.save();
  }

  async clearMustChangePassword(userId: string | Types.ObjectId): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, { mustChangePassword: false }).exec();
  }

  async findAll(filter: Record<string, unknown> = {}, page = 1, limit = 20): Promise<{ users: UserDocument[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      this.userModel.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);
    return { users, total, page, limit };
  }
}