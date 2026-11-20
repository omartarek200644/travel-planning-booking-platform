import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppTestModule } from './app-test.module';
import { UserRole, UserStatus } from '../../src/users/schemas/user.schema';

describe('Auth Integration Tests', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppTestModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'newuser@example.com',
          password: 'TestPass123',
          firstName: 'New',
          lastName: 'User',
          termsAccepted: true,
        })
        .expect(201);

      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('newuser@example.com');
      expect(response.body.user.firstName).toBe('New');
      expect(response.body.user.lastName).toBe('User');
      expect(response.body.user.role).toBe(UserRole.USER);
      expect(response.body).toHaveProperty('accessToken');

      // Check cookies are set
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const accessCookie = cookies.find((c: string) => c.startsWith('access_token='));
      const refreshCookie = cookies.find((c: string) => c.startsWith('refresh_token='));
      expect(accessCookie).toBeDefined();
      expect(refreshCookie).toBeDefined();
      expect(accessCookie).toContain('HttpOnly');
      expect(refreshCookie).toContain('HttpOnly');
    });

    it('should reject duplicate email', async () => {
      // First registration
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'duplicate@example.com',
          password: 'TestPass123',
          firstName: 'First',
          lastName: 'User',
          termsAccepted: true,
        });

      // Second registration with same email
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'duplicate@example.com',
          password: 'TestPass123',
          firstName: 'Second',
          lastName: 'User',
          termsAccepted: true,
        })
        .expect(409);
    });

    it('should reject invalid email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: 'TestPass123',
          firstName: 'Test',
          lastName: 'User',
          termsAccepted: true,
        })
        .expect(400);
    });

    it('should reject weak password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'weak@example.com',
          password: 'weak',
          firstName: 'Test',
          lastName: 'User',
          termsAccepted: true,
        })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      // First register a user
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'loginuser@example.com',
          password: 'TestPass123',
          firstName: 'Login',
          lastName: 'User',
          termsAccepted: true,
        });

      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'TestPass123',
        })
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('loginuser@example.com');
      expect(response.body).toHaveProperty('accessToken');

      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
    });

    it('should reject invalid password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'WrongPassword',
        })
        .expect(401);
    });

    it('should reject non-existent user', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'TestPass123',
        })
        .expect(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user with valid token', async () => {
      // Login first to get fresh cookies
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'TestPass123',
        });

      const cookies = loginResponse.headers['set-cookie'];

      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', cookies)
        .expect(200);

      expect(response.body.email).toBe('loginuser@example.com');
      expect(response.body.firstName).toBe('Login');
      expect(response.body.lastName).toBe('User');
      expect(response.body.role).toBe(UserRole.USER);
    });

    it('should reject request without token', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .expect(401);
    });
  });

  describe('PATCH /api/auth/change-password', () => {
    it('should change password with valid current password', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'TestPass123',
        });

      const cookies = loginResponse.headers['set-cookie'];

      await request(app.getHttpServer())
        .patch('/api/auth/change-password')
        .set('Cookie', cookies)
        .send({
          currentPassword: 'TestPass123',
          newPassword: 'NewPass123',
          confirmPassword: 'NewPass123',
        })
        .expect(200);
    });

    it('should reject incorrect current password', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'TestPass123',
        });

      const cookies = loginResponse.headers['set-cookie'];

      await request(app.getHttpServer())
        .patch('/api/auth/change-password')
        .set('Cookie', cookies)
        .send({
          currentPassword: 'WrongPassword',
          newPassword: 'NewPass123',
          confirmPassword: 'NewPass123',
        })
        .expect(400);
    });

    it('should reject mismatched new passwords', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'TestPass123',
        });

      const cookies = loginResponse.headers['set-cookie'];

      await request(app.getHttpServer())
        .patch('/api/auth/change-password')
        .set('Cookie', cookies)
        .send({
          currentPassword: 'TestPass123',
          newPassword: 'NewPass123',
          confirmPassword: 'DifferentPass456',
        })
        .expect(400);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should refresh access token with valid refresh token', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'TestPass123',
        });

      const cookies = loginResponse.headers['set-cookie'];

      const response = await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', cookies)
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(response.body.user.email).toBe('loginuser@example.com');
    });

    it('should reject request without refresh token', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .expect(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should logout and clear cookies', async () => {
      // Register and login a user for this test
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'logoutuser@example.com',
          password: 'TestPass123',
          firstName: 'Logout',
          lastName: 'User',
          termsAccepted: true,
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'logoutuser@example.com',
          password: 'TestPass123',
        });

      const cookies = loginResponse.headers['set-cookie'];

      const response = await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Cookie', cookies)
        .expect(200);

      expect(response.body.message).toBe('Logged out successfully');

      // Check cookies are cleared
      const clearCookies = response.headers['set-cookie'];
      expect(clearCookies).toBeDefined();
      const accessCookie = clearCookies.find((c: string) => c.startsWith('access_token='));
      const refreshCookie = clearCookies.find((c: string) => c.startsWith('refresh_token='));
      expect(accessCookie).toContain('Max-Age=0');
      expect(refreshCookie).toContain('Max-Age=0');
    });
  });

  describe('DELETE /api/auth/me (deactivate account)', () => {
    it('should deactivate account and clear cookies', async () => {
      // Register and login a new user for this test
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'deactivate@example.com',
          password: 'TestPass123',
          firstName: 'Deactivate',
          lastName: 'User',
          termsAccepted: true,
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'deactivate@example.com',
          password: 'TestPass123',
        });

      const cookies = loginResponse.headers['set-cookie'];

      const response = await request(app.getHttpServer())
        .delete('/api/auth/me')
        .set('Cookie', cookies)
        .expect(200);

      expect(response.body.message).toBe('Account deactivated successfully');

      // Check cookies are cleared
      const clearCookies = response.headers['set-cookie'];
      const accessCookie = clearCookies.find((c: string) => c.startsWith('access_token='));
      expect(accessCookie).toContain('Max-Age=0');
    });
  });
});