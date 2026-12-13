import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Like JwtAuthGuard, but it never rejects the request.
// If the cookie holds a valid token, req.user is set.
// If there is no token or it is invalid, req.user is null and the route still runs.
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  // Passport calls this after checking the token.
  // Returning null instead of throwing lets anonymous visitors through.
  handleRequest<TUser = any>(_err: any, user: TUser): TUser {
    return user || (null as any);
  }
}