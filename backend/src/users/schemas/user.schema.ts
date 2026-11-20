import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';

export type UserDocument = User & Document & {
  comparePassword(candidatePassword: string): Promise<boolean>;
  isLocked(): boolean;
  incrementFailedLogin(): Promise<void>;
  resetFailedLogin(): Promise<void>;
  verifyRefreshToken(token: string): Promise<boolean>;
  setRefreshToken(token: string): Promise<void>;
  revokeRefreshToken(): Promise<void>;
};

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  AIRLINE_MODERATOR = 'airline_moderator',
  HOTEL_MODERATOR = 'hotel_moderator',
}

export enum UserStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  DEACTIVATED = 'deactivated',
  PENDING_VERIFICATION = 'pending_verification',
}

@Schema({ timestamps: true, versionKey: false })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ required: true, minlength: 8 })
  passwordHash: string;

  @Prop({ required: true, trim: true })
  firstName: string;

  @Prop({ required: true, trim: true })
  lastName: string;

  @Prop({ type: String, enum: UserRole, default: UserRole.USER, index: true })
  role: UserRole;

  @Prop({ type: String, enum: UserStatus, default: UserStatus.ACTIVE, index: true })
  status: UserStatus;

  @Prop({ type: Types.ObjectId, ref: 'Airline', default: null, index: true })
  assignedAirlineId: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Hotel', default: null, index: true })
  assignedHotelId: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  lastLoginAt: Date | null;

  @Prop({ default: 0 })
  failedLoginAttempts: number;

  @Prop({ type: Date, default: null })
  lockedUntil: Date | null;

  @Prop({ default: false })
  emailVerified: boolean;

  @Prop({ type: String, default: null })
  emailVerificationToken: string | null;

  @Prop({ type: Date, default: null })
  emailVerificationExpires: Date | null;

  @Prop({ type: String, default: null })
  passwordResetToken: string | null;

  @Prop({ type: Date, default: null })
  passwordResetExpires: Date | null;

  @Prop({ type: [String], default: [] })
  preferences: string[];

  @Prop({ type: String, default: null })
  avatarUrl: string | null;

  // ACC-01: Terms and privacy consent
  @Prop({ required: true, default: false })
  termsAccepted: boolean;

  // ACC-09: Phone number
  @Prop({ type: String, default: null })
  phoneNumber: string | null;

  // ACC-13: Moderator must change password on first login
  @Prop({ default: false })
  mustChangePassword: boolean;

  // ACC-06: Refresh token revocation (store hash)
  @Prop({ type: String, default: null })
  refreshTokenHash: string | null;

  // Session expiry tracking (30 min inactivity)
  @Prop({ type: Date, default: null })
  lastActivityAt: Date | null;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Virtual for full name
UserSchema.virtual('fullName').get(function (this: UserDocument) {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for active status
UserSchema.virtual('isActive').get(function (this: UserDocument) {
  return this.status === UserStatus.ACTIVE;
});

// Virtual for admin check
UserSchema.virtual('isAdmin').get(function (this: UserDocument) {
  return this.role === UserRole.ADMIN;
});

// Virtual for moderator check
UserSchema.virtual('isModerator').get(function (this: UserDocument) {
  return (
    this.role === UserRole.AIRLINE_MODERATOR ||
    this.role === UserRole.HOTEL_MODERATOR
  );
});

// Ensure virtuals are serialized
UserSchema.set('toJSON', { virtuals: true });
UserSchema.set('toObject', { virtuals: true });

// Indexes
UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ role: 1, status: 1 });
UserSchema.index({ assignedAirlineId: 1 });
UserSchema.index({ assignedHotelId: 1 });

// Pre-save hook to hash password
UserSchema.pre('save', async function (this: UserDocument, opts: any) {
  if (!this.isModified('passwordHash')) {
    return;
  }
  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
});

// Instance method to compare passwords
UserSchema.methods.comparePassword = async function (
  this: UserDocument,
  candidatePassword: string,
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Instance method to check if account is locked
UserSchema.methods.isLocked = function (this: UserDocument): boolean {
  return !!(this.lockedUntil && this.lockedUntil > new Date());
};

// Instance method to increment failed login attempts
UserSchema.methods.incrementFailedLogin = async function (this: UserDocument): Promise<void> {
  this.failedLoginAttempts += 1;
  if (this.failedLoginAttempts >= 5) {
    this.lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // Lock for 15 minutes
  }
  await this.save();
};

// Instance method to reset failed login attempts
UserSchema.methods.resetFailedLogin = async function (this: UserDocument): Promise<void> {
  this.failedLoginAttempts = 0;
  this.lockedUntil = null;
  await this.save();
};

// Instance method to set refresh token hash (ACC-06)
UserSchema.methods.setRefreshToken = async function (
  this: UserDocument,
  token: string,
): Promise<void> {
  const salt = await bcrypt.genSalt(12);
  this.refreshTokenHash = await bcrypt.hash(token, salt);
  await this.save();
};

// Instance method to verify refresh token (ACC-06)
UserSchema.methods.verifyRefreshToken = async function (
  this: UserDocument,
  token: string,
): Promise<boolean> {
  if (!this.refreshTokenHash) return false;
  return bcrypt.compare(token, this.refreshTokenHash);
};

// Instance method to revoke refresh token (ACC-06)
UserSchema.methods.revokeRefreshToken = async function (
  this: UserDocument,
): Promise<void> {
  this.refreshTokenHash = null;
  await this.save();
};