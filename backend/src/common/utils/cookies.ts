import { Response } from 'express';

export interface TokenPayload {
  accessToken: string;
  refreshToken: string;
}

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days for refresh token
};

export const ACCESS_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 15 * 60 * 1000, // 15 minutes for access token
};

export function setAuthCookies(
  res: Response,
  { accessToken, refreshToken }: TokenPayload,
): void {
  res.cookie('access_token', accessToken, ACCESS_TOKEN_COOKIE_OPTIONS);
  res.cookie('refresh_token', refreshToken, COOKIE_OPTIONS);
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie('access_token', { ...ACCESS_TOKEN_COOKIE_OPTIONS, maxAge: 0 });
  res.clearCookie('refresh_token', { ...COOKIE_OPTIONS, maxAge: 0 });
}

export function getCookieOptions(isAccessToken: boolean) {
  return isAccessToken ? ACCESS_TOKEN_COOKIE_OPTIONS : COOKIE_OPTIONS;
}