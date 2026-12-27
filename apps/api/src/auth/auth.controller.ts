import { Body, Controller, Get, HttpCode, Inject, Patch, Post, Req, Res } from '@nestjs/common';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  type Urls,
} from '@dowr/shared';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { URLS } from '../config/config.tokens.js';
import { zod } from '../common/zod.pipe.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { CurrentUser, Public } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { ACCESS_COOKIE, type AuthUser, REFRESH_COOKIE, SessionService } from './session.service.js';

const QUARTER_HOUR = 15 * 60;
const HOUR = 3600;

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly limits: RateLimitService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  @Public()
  @RateLimit({ name: 'register', limit: 10, windowSeconds: HOUR })
  @Post('auth/register')
  async register(
    @Body(zod(registerSchema)) body: z.infer<typeof registerSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.auth.register(body);
    await this.sessions.start(user.id, response);
    return this.auth.me(user.id);
  }

  @Public()
  @RateLimit({ name: 'login', limit: 50, windowSeconds: QUARTER_HOUR })
  @HttpCode(200)
  @Post('auth/login')
  async login(
    @Body(zod(loginSchema)) body: z.infer<typeof loginSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.limits.hit('login-email', body.email, 10, QUARTER_HOUR);
    const user = await this.auth.login(body);
    await this.sessions.start(user.id, response);
    return this.auth.me(user.id);
  }

  // Generous: a whole team may share one address
  @Public()
  @RateLimit({ name: 'refresh', limit: 600, windowSeconds: QUARTER_HOUR })
  @HttpCode(204)
  @Post('auth/refresh')
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.sessions.rotate(cookie(request, REFRESH_COOKIE), response);
  }

  @Public()
  @RateLimit({ name: 'logout', limit: 600, windowSeconds: QUARTER_HOUR })
  @HttpCode(204)
  @Post('auth/logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const user = await this.sessions.authenticate(cookie(request, ACCESS_COOKIE));
    await this.sessions.stop(user?.sessionId, cookie(request, REFRESH_COOKIE), response);
  }

  @Public()
  @RateLimit({ name: 'forgot', limit: 20, windowSeconds: HOUR })
  @HttpCode(204)
  @Post('auth/forgot-password')
  async forgot(@Body(zod(forgotPasswordSchema)) body: z.infer<typeof forgotPasswordSchema>) {
    await this.limits.hit('forgot-email', body.email, 5, HOUR);
    await this.auth.forgotPassword(body.email);
  }

  @Public()
  @RateLimit({ name: 'reset', limit: 20, windowSeconds: HOUR })
  @HttpCode(200)
  @Post('auth/reset-password')
  async reset(
    @Body(zod(resetPasswordSchema)) body: z.infer<typeof resetPasswordSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.auth.resetPassword(body);
    await this.sessions.start(user.id, response);
    return this.auth.me(user.id);
  }

  @Get('realtime/token')
  async realtimeToken(@CurrentUser() user: AuthUser) {
    const token = await this.sessions.realtimeToken(user.sessionId);
    return { token, url: this.urls.realtime() };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Patch('me')
  async updateMe(
    @CurrentUser() user: AuthUser,
    @Body(zod(updateProfileSchema)) body: z.infer<typeof updateProfileSchema>,
  ) {
    await this.auth.updateProfile(user.id, body);
    return this.auth.me(user.id);
  }

  @HttpCode(204)
  @Post('me/password')
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body(zod(changePasswordSchema)) body: z.infer<typeof changePasswordSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.limits.hit('change-password', user.id, 10, QUARTER_HOUR);
    await this.auth.changePassword(user.id, body);
    await this.sessions.start(user.id, response);
  }
}

function cookie(request: Request, name: string) {
  return (request.cookies as Record<string, string | undefined>)[name];
}
