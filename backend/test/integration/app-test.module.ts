import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CommonModule } from '../../src/common/common.module';
import { UsersService } from '../../src/users/users.service';
import { UsersService } from '../../src/users/users.service';
import { AdminService } from '../../src/admin/admin.service';
import { AuditLogService } from '../../src/admin/audit-log.service';
import { AuthService } from '../../src/auth/auth.service';
import { AuthController } from '../../src/auth/auth.controller';
import { UsersController } from '../../src/users/users.controller';
import { AdminController } from '../../src/admin/admin.controller';
import { UserRole, UserStatus } from '../../src/users/schemas/user.schema';
import { ProviderType } from '../../src/admin/schemas/moderator-assignment.schema';
import { getModelToken } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

// In-memory test storage
const testUsers: Map<string, any> = new Map();
const testAssignments: Map<string, any> = new Map();
let userIdCounter = 1;

function createMockUser(overrides: Partial<any> = {}) {
  const id = (userIdCounter++).toString().padStart(24, '0');
  return {
    _id: id,
    id,
    email: `user${id}@example.com`,
    passwordHash: '$2b$12$hashedpassword',
    firstName: 'Test',
    lastName: 'User',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
    assignedAirlineId: null,
    assignedHotelId: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    emailVerified: true,
    lastLoginAt: null,
    lastActivityAt: null,
    preferences: [],
    avatarUrl: null,
    fullName: 'Test User',
    isActive: true,
    isAdmin: false,
    isModerator: false,
    termsAccepted: false,
    phoneNumber: null,
    mustChangePassword: false,
    refreshTokenHash: null,
    comparePassword: async (pwd: string) => pwd === 'TestPass123',
    incrementFailedLogin: async () => {},
    resetFailedLogin: async () => {},
    setRefreshToken: async () => {},
    revokeRefreshToken: async () => {},
    verifyRefreshToken: async () => true,
    save: async function() { return this; },
    ...overrides,
  };
}

// Mock UsersService
const mockUsersService = {
  create: jest.fn(async (dto: any) => {
    const user = createMockUser({
      email: dto.email,
      firstName: dto.firstName,
      lastName: dto.lastName,
      passwordHash: dto.password,
    });
    testUsers.set(user.email, user);
    return user;
  }),
  findByEmail: jest.fn(async (email: string) => testUsers.get(email) || null),
  findById: jest.fn(async (id: string) => {
    for (const u of testUsers.values()) {
      if (u.id === id || u._id === id) return u;
    }
    return null;
  }),
  findByIdOrThrow: jest.fn(async (id: string) => {
    const user = await mockUsersService.findById(id);
    if (!user) throw new Error('User not found');
    return user;
  }),
  updateProfile: jest.fn(async (id: string, dto: any) => {
    const user = await mockUsersService.findById(id);
    if (!user) throw new Error('User not found');
    if (dto.firstName) user.firstName = dto.firstName;
    if (dto.lastName) user.lastName = dto.lastName;
    if (dto.email) user.email = dto.email;
    if (dto.preferences) user.preferences = dto.preferences.split(',').map((p: string) => p.trim());
    user.fullName = `${user.firstName} ${user.lastName}`;
    testUsers.set(user.email, user);
    return user;
  }),
  changePassword: jest.fn(async (id: string, dto: any) => {
    const user = await mockUsersService.findById(id);
    if (!user) throw new Error('User not found');
    if (dto.currentPassword !== 'TestPass123') throw new Error('Current password is incorrect');
    if (dto.newPassword !== dto.confirmPassword) throw new Error('New passwords do not match');
    user.passwordHash = dto.newPassword;
    return user.save();
  }),
  deactivateAccount: jest.fn(async (id: string) => {
    const user = await mockUsersService.findById(id);
    if (!user) throw new Error('User not found');
    user.status = UserStatus.DEACTIVATED;
    return user.save();
  }),
  updateLastLogin: jest.fn(async (id: string) => {}),
  incrementFailedLogin: jest.fn(async (id: string) => {}),
  resetFailedLogin: jest.fn(async (id: string) => {}),
  setPasswordResetToken: jest.fn(async (id: string, token: string, expires: Date) => {}),
  findByPasswordResetToken: jest.fn(async (token: string) => null),
  clearPasswordResetToken: jest.fn(async (id: string) => {}),
  adminResetPassword: jest.fn(async (id: string, newPassword: string) => {
    const user = await mockUsersService.findById(id);
    if (!user) throw new Error('User not found');
    user.passwordHash = newPassword;
    return user.save();
  }),
  adminUpdateStatus: jest.fn(async (id: string, status: UserStatus) => {
    const user = await mockUsersService.findById(id);
    if (!user) throw new Error('User not found');
    user.status = status;
    return user.save();
  }),
  findAll: jest.fn(async (filter: any = {}, page = 1, limit = 20) => {
    let users = Array.from(testUsers.values());
    if (filter.role) users = users.filter(u => u.role === filter.role);
    if (filter.status) users = users.filter(u => u.status === filter.status);
    const total = users.length;
    const skip = (page - 1) * limit;
    users = users.slice(skip, skip + limit);
    return { users, total, page, limit };
  }),
};

// Mock AdminService
const mockAdminService = {
  createModerator: jest.fn(async (dto: any) => {
    const user = createMockUser({
      email: dto.email,
      firstName: dto.firstName,
      lastName: dto.lastName,
      role: dto.providerType === 'airline' ? UserRole.AIRLINE_MODERATOR : UserRole.HOTEL_MODERATOR,
      assignedAirlineId: dto.providerType === 'airline' ? dto.providerId : null,
      assignedHotelId: dto.providerType === 'hotel' ? dto.providerId : null,
    });
    testUsers.set(user.email, user);

    const assignment = {
      _id: (userIdCounter++).toString().padStart(24, '0'),
      userId: user._id,
      providerType: dto.providerType,
      providerId: dto.providerId,
      isActive: true,
      assignedAt: new Date(),
    };
    testAssignments.set(`${user._id}-${dto.providerType}`, assignment);

    return user;
  }),
  findAllAccounts: jest.fn(async (page = 1, limit = 20, role?: UserRole, status?: UserStatus) => {
    let users = Array.from(testUsers.values());
    if (role) users = users.filter(u => u.role === role);
    if (status) users = users.filter(u => u.status === status);
    const total = users.length;
    const skip = (page - 1) * limit;
    users = users.slice(skip, skip + limit);
    return { users, total, page, limit };
  }),
  updateAccountStatus: jest.fn(async (userId: string, dto: any, adminId: string) => {
    if (userId === adminId) throw new Error('Cannot change your own account status');
    const user = await mockUsersService.findById(userId);
    if (!user) throw new Error('User not found');
    user.status = dto.status;
    return user.save();
  }),
  updateProviderStatus: jest.fn(async (type: string, providerId: string, isActive: boolean) => {}),
  adminResetPassword: jest.fn(async (userId: string, dto: any) => {
    return mockUsersService.adminResetPassword(userId, dto.newPassword);
  }),
  getModeratorAssignments: jest.fn(async (userId?: string) => {
    let assignments = Array.from(testAssignments.values());
    if (userId) assignments = assignments.filter(a => a.userId === userId);
    return assignments;
  }),
  revokeModeratorAssignment: jest.fn(async (assignmentId: string) => {}),
  getAllBookings: jest.fn(async (page = 1, limit = 20) => ({ bookings: [], total: 0 })),
  getReports: jest.fn(async (page = 1, limit = 20) => ({ reports: [], total: 0 })),
  handleReport: jest.fn(async (reportId: string, action: string) => {}),
  deleteContent: jest.fn(async (type: string, id: string) => {}),
};

// Mock AuditLogService
const mockAuditLogService = {
  logAction: jest.fn(async (params: any) => {}),
  findAll: jest.fn(async (page = 1, limit = 50) => ({ logs: [], total: 0, page, limit })),
};


// Mock AuthService
const mockAuthService = {
  register: jest.fn(async (dto: any, res: any) => {
    if (!dto.termsAccepted) throw new Error('Terms and privacy policy must be accepted');
    const user = await mockUsersService.create(dto);
    const accessToken = `mock-access-token-${user.id}`;
    const refreshToken = `mock-refresh-token-${user.id}`;

    // Set cookies - simulate set-cookie header
    const cookies = [
      `access_token=${accessToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=900`,
      `refresh_token=${refreshToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`,
    ];
    res.setHeader('set-cookie', cookies);
    (res as any).cookies = { access_token: accessToken, refresh_token: refreshToken };

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        fullName: user.fullName,
      },
      accessToken,
    };
  }),
  login: jest.fn(async (dto: any, res: any) => {
    const user = await mockUsersService.findByEmail(dto.email);
    if (!user) throw new Error('Invalid credentials');
    if (user.status === UserStatus.SUSPENDED) throw new Error('account suspended');
    if (user.status !== UserStatus.ACTIVE) throw new Error('Account is not active');

    const accessToken = `mock-access-token-${user.id}`;
    const refreshToken = `mock-refresh-token-${user.id}`;

    const cookies = [
      `access_token=${accessToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=900`,
      `refresh_token=${refreshToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`,
    ];
    res.setHeader('set-cookie', cookies);
    (res as any).cookies = { access_token: accessToken, refresh_token: refreshToken };

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        fullName: user.fullName,
      },
      accessToken,
    };
  }),
  logout: jest.fn(async (userId: string, res: any) => {
    // Mock revoke refresh token
    const cookies = [
      'access_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      'refresh_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
    ];
    res.setHeader('set-cookie', cookies);
    (res as any).cookies = { access_token: '', refresh_token: '' };
    return { message: 'Logged out successfully' };
  }),
  refreshTokens: jest.fn(async (req: any, res: any) => {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) throw new Error('Refresh token not found');

    // Extract user ID from mock token
    const userId = refreshToken.replace('mock-refresh-token-', '');
    const user = await mockUsersService.findById(userId);
    if (!user) throw new Error('Invalid or expired refresh token');

    const newAccessToken = `mock-access-token-${user.id}`;
    const newRefreshToken = `mock-refresh-token-${user.id}`;

    const cookies = [
      `access_token=${newAccessToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=900`,
      `refresh_token=${newRefreshToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`,
    ];
    res.setHeader('set-cookie', cookies);
    (res as any).cookies = { access_token: newAccessToken, refresh_token: newRefreshToken };

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        fullName: user.fullName,
      },
      accessToken: newAccessToken,
    };
  }),
  getProfile: jest.fn(async (userId: string) => {
    const user = await mockUsersService.findById(userId);
    if (!user) throw new Error('User not found');
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      fullName: user.fullName,
    };
  }),
  changePassword: jest.fn(async (userId: string, dto: any) => {
    return mockUsersService.changePassword(userId, dto);
  }),
  deactivateAccount: jest.fn(async (userId: string, res: any) => {
    await mockUsersService.deactivateAccount(userId);
    const cookies = [
      'access_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      'refresh_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
    ];
    res.setHeader('set-cookie', cookies);
    (res as any).cookies = { access_token: '', refresh_token: '' };
  }),
};

// Dummy model mocks to satisfy MongooseModule tokens
const mockUserModel = {};
const mockAssignmentModel = {};

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: true,
    }),
    JwtModule.register({
      secret: 'test-secret',
      signOptions: { expiresIn: '1h' },
    }),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    CommonModule,
  ],
  controllers: [AuthController, UsersController, AdminController],
  providers: [
    {
      provide: UsersService,
      useValue: mockUsersService,
    },
    {
      provide: 'UsersService',
      useValue: mockUsersService,
    },
    {
      provide: AdminService,
      useValue: mockAdminService,
    },
    {
      provide: 'AdminService',
      useValue: mockAdminService,
    },
    {
      provide: AuthService,
      useValue: mockAuthService,
    },
    {
      provide: 'AuthService',
      useValue: mockAuthService,
    },
    {
      provide: AuditLogService,
      useValue: mockAuditLogService,
    },
    {
      provide: 'AuditLogService',
      useValue: mockAuditLogService,
    },
    {
      provide: getModelToken('User'),
      useValue: mockUserModel,
    },
    {
      provide: getModelToken('ModeratorAssignment'),
      useValue: mockAssignmentModel,
    },
  ],
})
export class AppTestModule {}

// Export test utilities
export { testUsers, testAssignments, mockUsersService, mockAdminService, mockAuthService, createMockUser };