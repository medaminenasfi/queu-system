import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Logger,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  DEFAULT_LOCALE,
  localeSchema,
  phoneCodeSchema,
  phoneLoginSchema,
  type Urls,
} from '@dowr/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../common/app-error.js';
import { zod } from '../common/zod.pipe.js';
import { URLS } from '../config/config.tokens.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { CurrentUser, Public } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { GOOGLE_COOKIE, GoogleService } from './google.service.js';
import { PhoneCodeService } from './phone-code.service.js';
import { type AuthUser, SessionService } from './session.service.js';

const HOUR = 3600;
const startSchema = z.object({ locale: localeSchema.catch(DEFAULT_LOCALE) });
const callbackSchema = z.object({
  code: z.string().max(2000).optional().catch(undefined),
  state: z.string().max(200).optional().catch(undefined),
});

/** Google, and codes by SMS. */
@Controller()
export class LoginMethodsController {
  private readonly logger = new Logger('Login');

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly google: GoogleService,
    private readonly codes: PhoneCodeService,
    private readonly limits: RateLimitService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  @Public()
  @RateLimit({ name: 'google', limit: 50, windowSeconds: HOUR })
  @Get('auth/google')
  startGoogle(
    @Query(zod(startSchema)) { locale }: z.infer<typeof startSchema>,
    @Res() response: Response,
  ) {
    response.redirect(303, this.google.start(locale, response));
  }

  /** A person arrives here, so every problem leads back to the login page. */
  @Public()
  @RateLimit({ name: 'google-callback', limit: 50, windowSeconds: HOUR })
  @Get('auth/google/callback')
  async finishGoogle(
    @Query(zod(callbackSchema)) query: z.infer<typeof callbackSchema>,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const cookies = request.cookies as Record<string, string | undefined>;
    const flow = this.google.takeFlow(cookies[GOOGLE_COOKIE], response);
    const locale = flow?.locale ?? DEFAULT_LOCALE;
    try {
      if (!flow) throw new Error('no attempt in this browser');
      const user = await this.auth.loginWithGoogle(await this.google.profile(query, flow));
      await this.sessions.start(user.id, response);
      response.redirect(303, this.urls.app(locale));
    } catch (error) {
      this.logger.warn(`Google: ${(error as Error).message}`);
      response.redirect(303, this.urls.app(locale, 'login?error=google'));
    }
  }

  /** Says nothing about whether the number has an account, and texts only those that do. */
  @Public()
  @RateLimit({ name: 'phone-send', limit: 20, windowSeconds: HOUR })
  @HttpCode(204)
  @Post('auth/phone/code')
  async sendLoginCode(@Body(zod(phoneCodeSchema)) { phone }: z.infer<typeof phoneCodeSchema>) {
    this.codes.assertAvailable();
    await this.limits.hit('phone-send-number', phone, 5, HOUR);
    void this.auth
      .findByPhone(phone)
      .then((user) => user && this.codes.send('login', phone, user.locale))
      .catch((error: Error) => this.logger.warn(`Code not sent: ${error.name}`));
  }

  @Public()
  @RateLimit({ name: 'phone-login', limit: 50, windowSeconds: HOUR })
  @HttpCode(200)
  @Post('auth/phone/login')
  async loginWithPhone(
    @Body(zod(phoneLoginSchema)) { phone, code }: z.infer<typeof phoneLoginSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const isRight = await this.codes.use('login', phone, code);
    const user = isRight && (await this.auth.findByPhone(phone));
    if (!user) throw badCode();
    await this.sessions.start(user.id, response);
    return this.auth.me(user.id);
  }

  @HttpCode(204)
  @Post('me/phone/code')
  async sendPhoneCode(
    @CurrentUser() user: AuthUser,
    @Body(zod(phoneCodeSchema)) { phone }: z.infer<typeof phoneCodeSchema>,
  ) {
    this.codes.assertAvailable();
    // Every SMS costs money
    await this.limits.hit('phone-add', user.id, 5, 24 * HOUR);
    await this.limits.hit('phone-send-number', phone, 5, HOUR);
    const { locale } = await this.auth.me(user.id);
    if (!(await this.codes.send(`add:${user.id}`, phone, locale))) {
      throw new AppError(502, 'SMS_UNAVAILABLE', 'The SMS was not sent');
    }
  }

  @HttpCode(200)
  @Post('me/phone')
  async setPhone(
    @CurrentUser() user: AuthUser,
    @Body(zod(phoneLoginSchema)) { phone, code }: z.infer<typeof phoneLoginSchema>,
  ) {
    if (!(await this.codes.use(`add:${user.id}`, phone, code))) throw badCode();
    await this.auth.setPhone(user.id, phone);
    return this.auth.me(user.id);
  }

  @HttpCode(204)
  @Delete('me/phone')
  async removePhone(@CurrentUser() user: AuthUser) {
    await this.auth.setPhone(user.id, null);
  }
}

const badCode = () => new AppError(400, 'BAD_CODE', 'Wrong or expired code');
