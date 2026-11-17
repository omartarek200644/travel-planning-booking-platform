import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppTestModule } from './app-test.module';
import { UserRole, UserStatus } from '../../src/users/schemas/user.schema';

describe('Users Integration Tests', () => {
  let app: INestApplication;
  let userCookies: string[];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppTestModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Register and login a user
    const registerResponse = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'user@example.com',
        password: 'TestPass123',
        firstName: 'Test',
        lastName: 'User',
      });

    userCookies = registerResponse.headers['set-cookie'];
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/users/me', () => {
    it('should return current user profile', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/users/me')
        .set('Cookie', userCookies)
        .expect(200);

      expect(response.body.email).toBe('user@example.com');
      expect(response.body.firstName).toBe('Test');
      expect(response.body.lastName).toBe('User');
      expect(response.body.role).toBe(UserRole.USER);
      expect(response.body.fullName).toBe('Test User');
    });

    it('should reject request without token', async () => {
      await request(app.getHttpServer())
        .get('/api/users/me')
        .expect(401);
    });
  });

  describe('PATCH /api/users/me', () => {
    it('should update first name', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/users/me')
        .set('Cookie', userCookies)
        .send({
          firstName: 'Updated',
        })
        .expect(200);

      expect(response.body.firstName).toBe('Updated');
      expect(response.body.lastName).toBe('User');
      expect(response.body.fullName).toBe('Updated User');
    });

    it('should update last name', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/users/me')
        .set('Cookie', userCookies)
        .send({
          lastName: 'UpdatedLast',
        })
        .expect(200);

      expect(response.body.lastName).toBe('UpdatedLast');
    });

    it('should update email', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/users/me')
        .set('Cookie', userCookies)
        .send({
          email: 'updated@example.com',
        })
        .expect(200);

      expect(response.body.email).toBe('updated@example.com');
    });

    it('should reject invalid email', async () => {
      await request(app.getHttpServer())
        .patch('/api/users/me')
        .set('Cookie', userCookies)
        .send({
          email: 'invalid-email',
        })
        .expect(400);
    });

    it('should reject duplicate email', async () => {
      // Create another user
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'another@example.com',
          password: 'TestPass123',
          firstName: 'Another',
          lastName: 'User',
        });

      // Try to change email to existing one
      await request(app.getHttpServer())
        .patch('/api/users/me')
        .set('Cookie', userCookies)
        .send({
          email: 'another@example.com',
        })
        .expect(409);
    });
  });

  describe('DELETE /api/users/me (deactivate account)', () => {
    it('should deactivate account', async () => {
      // Register a new user for this test
      const registerResponse = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'deactivate2@example.com',
          password: 'TestPass123',
          firstName: 'Deactivate',
          lastName: 'User2',
        });

      const cookies = registerResponse.headers['set-cookie'];

      const response = await request(app.getHttpServer())
        .delete('/api/users/me')
        .set('Cookie', cookies)
        .expect(200);

      expect(response.body.message).toBe('Account deactivated successfully');
    });
  });
});