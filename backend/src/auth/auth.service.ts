import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import * as crypto from 'crypto';
import { UsersService } from '../users/users.service';
import { User, UserDocument, UserRole, UserStatus } from '../users/schemas/user.schema';
import { RegisterDto } from '../users/dto/register.dto';
import { LoginDto } from '../users/dto/login.dto';
import { ChangePasswordDto } from '../users/dto/change-password.dto';
import { AuthResponseDto, UserResponseDto } from './dto/auth-response.dto';
import { setAuthCookies, clearAuthCookies } from '../common/utils/cookies';
import type { JwtPayload } from './strategies/jwt.strategy';
import type { RefreshJwtPayload } from './strategies/jwt-refresh.strategy';

// Extend Request to include cookies
interface RequestWithCookies extends Request {
  cookies: Record<string, string>;
}

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto, res: Response): Promise<AuthResponseDto> {
    const user = await this.usersService.create(registerDto);
    return this.generateAuthResponse(user, res);
  }

  async login(loginDto: LoginDto, res: Response): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(loginDto.email);
    if (!user) {
      await this.usersService.incrementFailedLogin(loginDto.email);
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account is not active');
    }

    if (user.isLocked()) {
      throw new UnauthorizedException('Account temporarily locked due to failed attempts. Try again later.');
    }

    const isMatch = await user.comparePassword(loginDto.password);
    if (!isMatch) {
      await user.incrementFailedLogin();
      throw new UnauthorizedException('Invalid credentials');
    }

    await user.resetFailedLogin();
    await this.usersService.updateLastLogin(user._id);

    return this.generateAuthResponse(user, res);
  }

  async logout(res: Response): Promise<{ message: string }> {
    clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  async refreshTokens(req: RequestWithCookies, res: Response): Promise<AuthResponseDto> {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token not found');
    }

    try {
      const payload = this.jwtService.verify<RefreshJwtPayload>(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      });

      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid token type');
      }

      const user = await this.usersService.findById(payload.sub);
      if (!user || user.status !== UserStatus.ACTIVE) {
        throw new UnauthorizedException('User not found or inactive');
      }

      return this.generateAuthResponse(user, res);
    } catch (error) {
      clearAuthCookies(res);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async getProfile(userId: string): Promise<UserResponseDto> {
    const user = await this.usersService.findByIdOrThrow(userId);
    return this.mapUserToResponse(user);
  }

  async changePassword(userId: string, changePasswordDto: ChangePasswordDto): Promise<void> {
    await this.usersService.changePassword(userId, changePasswordDto);
  }

  async deactivateAccount(userId: string, res: Response): Promise<void> {
    await this.usersService.deactivateAccount(userId);
    clearAuthCookies(res);
  }

  private generateAuthResponse(user: UserDocument, res: Response): AuthResponseDto {
    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);

    setAuthCookies(res, { accessToken, refreshToken });

    return {
      user: this.mapUserToResponse(user),
      accessToken, // Also return in body for Swagger testing
    };
  }

  private generateAccessToken(user: UserDocument): string {
    const payload: JwtPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      status: user.status,
      assignedAirlineId: user.assignedAirlineId?.toString(),
      assignedHotelId: user.assignedHotelId?.toString(),
    };
    return this.jwtService.sign(payload, {
      secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_ACCESS_TOKEN_EXPIRY') ?? '15m',
    } as any);
  }

  private generateRefreshToken(user: UserDocument): string {
    const payload: RefreshJwtPayload = {
      sub: user._id.toString(),
      email: user.email,
      type: 'refresh',
    };
    return this.jwtService.sign(payload, {
      secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_REFRESH_TOKEN_EXPIRY') ?? '7d',
    } as any);
  }

  private mapUserToResponse(user: UserDocument): UserResponseDto {
    return {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      fullName: `${user.firstName} ${user.lastName}`,
    };
  }
}