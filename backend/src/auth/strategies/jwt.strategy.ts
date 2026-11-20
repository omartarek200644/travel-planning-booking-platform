import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { UserRole, UserStatus } from '../../users/schemas/user.schema';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  assignedAirlineId?: string;
  assignedHotelId?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => req?.cookies?.access_token,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    // ACC-05: Check if user is suspended - return specific message
    if (payload.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('account suspended');
    }

    // Check if user is still active
    if (payload.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account is not active');
    }

    // ACC-06: Check session expiry (30 minutes inactivity)
    // Note: This would require fetching the user from DB to check lastActivityAt
    // For performance, we can skip this check in the strategy and handle it in a guard
    // or check it periodically. For now, we'll add a comment.
    // TODO: Implement session expiry check via a guard that fetches user and checks lastActivityAt

    return payload;
  }
}