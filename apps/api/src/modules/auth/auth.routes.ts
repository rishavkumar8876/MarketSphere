import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { UnauthorizedError } from '../../utils/errors.js';
import { loginSchema, refreshSchema, registerSchema } from './auth.schema.js';
import {
  loginUser,
  registerUser,
  revokeRefreshToken,
  rotateRefreshToken,
} from './auth.service.js';
import { env } from '../../config/env.js';

export const authRouter = Router();

const REFRESH_COOKIE_NAME = 'ms_refresh_token';

function setRefreshCookie(res: any, token: string) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production' || env.NODE_ENV === 'staging',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const user = await registerUser(input);
    res.status(201).json({ success: true, data: user, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body ?? {});
    const rawToken = body.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawToken) {
      throw new UnauthorizedError('Refresh token is required');
    }
    const tokens = await rotateRefreshToken(rawToken);
    setRefreshCookie(res, tokens.refreshToken);
    res.status(200).json({
      success: true,
      data: tokens,
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
    if (rawToken) {
      await revokeRefreshToken(rawToken);
    }
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    res.status(200).json({ success: true, data: { loggedOut: true }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, (req, res) => {
  res.status(200).json({ success: true, data: req.user, requestId: req.requestId });
});
