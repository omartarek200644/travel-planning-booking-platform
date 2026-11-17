import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppTestModule } from './app-test.module';
import { UserRole, UserStatus } from '../../src/users/schemas/user.schema';
import { ProviderType } from '../../src/admin/schemas/moderator-assignment.schema';

describe('Admin Integration Tests', () => {
  let app: INestApplication;
  let adminCookies: string[];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppTestModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Create admin user directly in mock
    const mockUsersService = moduleFixture.get('UsersService');
    const adminUser = await mockUsersService.create({
      email: 'admin@example.com',
      password: 'AdminPass123',
      firstName: 'Admin',
      lastName: 'User',
    });
    adminUser.role = UserRole.ADMIN;
    adminUser.status = UserStatus.ACTIVE;

    // Login as admin
    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'admin@example.com',
        password: 'AdminPass123',
      });

    adminCookies = adminLogin.headers['set-cookie'];
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/admin/moderators', () => {
    it('should create airline moderator', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/admin/moderators')
        .set('Cookie', adminCookies)
        .send({
          email: 'airline.mod@example.com',
          password: 'ModPass123',
          firstName: 'Airline',
          lastName: 'Moderator',
          providerType: ProviderType.AIRLINE,
          providerId: '507f1f77bcf86cd799439011',
        })
        .expect(201);

      expect(response.body.email).toBe('airline.mod@example.com');
      expect(response.body.role).toBe(UserRole.AIRLINE_MODERATOR);
    });

    it('should create hotel moderator', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/admin/moderators')
        .set('Cookie', adminCookies)
        .send({
          email: 'hotel.mod@example.com',
          password: 'ModPass123',
          firstName: 'Hotel',
          lastName: 'Moderator',
          providerType: ProviderType.HOTEL,
          providerId: '507f1f77bcf86cd799439012',
        })
        .expect(201);

      expect(response.body.email).toBe('hotel.mod@example.com');
      expect(response.body.role).toBe(UserRole.HOTEL_MODERATOR);
    });

    it('should reject duplicate email', async () => {
      await request(app.getHttpServer())
        .post('/api/admin/moderators')
        .set('Cookie', adminCookies)
        .send({
          email: 'airline.mod@example.com',
          password: 'ModPass123',
          firstName: 'Airline',
          lastName: 'Moderator',
          providerType: ProviderType.AIRLINE,
          providerId: '507f1f77bcf86cd799439011',
        })
        .expect(409);
    });

    it('should reject invalid provider ID', async () => {
      await request(app.getHttpServer())
        .post('/api/admin/moderators')
        .set('Cookie', adminCookies)
        .send({
          email: 'invalid.mod@example.com',
          password: 'ModPass123',
          firstName: 'Invalid',
          lastName: 'Moderator',
          providerType: ProviderType.AIRLINE,
          providerId: 'invalid-id',
        })
        .expect(400);
    });

    it('should reject non-admin access', async () => {
      // Login as regular user
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'regular@example.com',
          password: 'UserPass123',
          firstName: 'Regular',
          lastName: 'User',
        });

      const userLogin = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'regular@example.com',
          password: 'UserPass123',
        });

      const userCookies = userLogin.headers['set-cookie'];

      await request(app.getHttpServer())
        .post('/api/admin/moderators')
        .set('Cookie', userCookies)
        .send({
          email: 'unauthorized.mod@example.com',
          password: 'ModPass123',
          firstName: 'Unauthorized',
          lastName: 'Moderator',
          providerType: ProviderType.AIRLINE,
          providerId: '507f1f77bcf86cd799439011',
        })
        .expect(403);
    });
  });

  describe('GET /api/admin/accounts', () => {
    it('should list all accounts with pagination', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/admin/accounts')
        .set('Cookie', adminCookies)
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('users');
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('page', 1);
      expect(response.body).toHaveProperty('limit', 10);
      expect(Array.isArray(response.body.users)).toBe(true);
    });

    it('should filter by role', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/admin/accounts')
        .set('Cookie', adminCookies)
        .query({ role: UserRole.ADMIN })
        .expect(200);

      expect(response.body.users.every((u: any) => u.role === UserRole.ADMIN)).toBe(true);
    });

    it('should filter by status', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/admin/accounts')
        .set('Cookie', adminCookies)
        .query({ status: UserStatus.ACTIVE })
        .expect(200);

      expect(response.body.users.every((u: any) => u.status === UserStatus.ACTIVE)).toBe(true);
    });
  });

  describe('PATCH /api/admin/accounts/:id/suspend', () => {
    it('should suspend a user account', async () => {
      // First create a regular user to suspend
      const mockUsersService = (await import('./app-test.module')).mockUsersService;
      const testUser = await mockUsersService.create({
        email: 'tosuspend@example.com',
        password: 'TestPass123',
        firstName: 'To',
        lastName: 'Suspend',
      });

      const response = await request(app.getHttpServer())
        .patch(`/api/admin/accounts/${testUser.id}/suspend`)
        .set('Cookie', adminCookies)
        .send({
          status: UserStatus.SUSPENDED,
          reason: 'Terms violation',
        })
        .expect(200);

      expect(response.body.status).toBe(UserStatus.SUSPENDED);
    });

    it('should reject suspending own account', async () => {
      const adminMe = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', adminCookies);

      await request(app.getHttpServer())
        .patch(`/api/admin/accounts/${adminMe.body.id}/suspend`)
        .set('Cookie', adminCookies)
        .send({
          status: UserStatus.SUSPENDED,
        })
        .expect(400);
    });

    it('should reject non-admin access', async () => {
      const userLogin = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'regular@example.com',
          password: 'UserPass123',
        });

      const userCookies = userLogin.headers['set-cookie'];

      await request(app.getHttpServer())
        .patch(`/api/admin/accounts/some-id/suspend`)
        .set('Cookie', userCookies)
        .send({
          status: UserStatus.SUSPENDED,
        })
        .expect(403);
    });
  });

  describe('PATCH /api/admin/accounts/:id/reactivate', () => {
    it('should reactivate a suspended account', async () => {
      const mockUsersService = (await import('./app-test.module')).mockUsersService;
      const testUser = await mockUsersService.create({
        email: 'toreactivate@example.com',
        password: 'TestPass123',
        firstName: 'To',
        lastName: 'Reactivate',
      });
      testUser.status = UserStatus.SUSPENDED;

      const response = await request(app.getHttpServer())
        .patch(`/api/admin/accounts/${testUser.id}/reactivate`)
        .set('Cookie', adminCookies)
        .expect(200);

      expect(response.body.status).toBe(UserStatus.ACTIVE);
    });
  });

  describe('PATCH /api/admin/providers/:type/:id/deactivate', () => {
    it('should deactivate airline provider', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/admin/providers/airline/507f1f77bcf86cd799439011/deactivate')
        .set('Cookie', adminCookies)
        .expect(200);

      expect(response.body.message).toContain('deactivated');
    });

    it('should deactivate hotel provider', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/admin/providers/hotel/507f1f77bcf86cd799439012/deactivate')
        .set('Cookie', adminCookies)
        .expect(200);

      expect(response.body.message).toContain('deactivated');
    });

    it('should reject invalid provider type', async () => {
      await request(app.getHttpServer())
        .patch('/api/admin/providers/invalid/507f1f77bcf86cd799439011/deactivate')
        .set('Cookie', adminCookies)
        .expect(400);
    });
  });

  describe('POST /api/admin/users/:id/reset-password', () => {
    it('should reset user password as admin', async () => {
      const mockUsersService = (await import('./app-test.module')).mockUsersService;
      const testUser = await mockUsersService.create({
        email: 'resetpass@example.com',
        password: 'OldPass123',
        firstName: 'Reset',
        lastName: 'Pass',
      });

      const response = await request(app.getHttpServer())
        .post(`/api/admin/users/${testUser.id}/reset-password`)
        .set('Cookie', adminCookies)
        .send({
          newPassword: 'NewAdminResetPass123',
        })
        .expect(200);

      expect(response.body.message).toBe('Password reset successfully');
    });

    it('should reject non-admin access', async () => {
      const userLogin = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'regular@example.com',
          password: 'UserPass123',
        });

      const userCookies = userLogin.headers['set-cookie'];

      await request(app.getHttpServer())
        .post('/api/admin/users/some-id/reset-password')
        .set('Cookie', userCookies)
        .send({
          newPassword: 'AnotherPass123',
        })
        .expect(403);
    });
  });
});