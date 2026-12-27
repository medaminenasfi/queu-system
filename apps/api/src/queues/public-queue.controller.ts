import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req, Res } from '@nestjs/common';
import {
  type ApiEnv,
  feedbackSchema,
  JOIN_COOKIE,
  joinSchema,
  type Platform,
  pushSubscriptionSchema,
} from '@dowr/shared';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { Public } from '../auth/auth.guard.js';
import { randomToken } from '../common/tokens.js';
import { zod } from '../common/zod.pipe.js';
import { ENV } from '../config/config.tokens.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { LineService } from './line.service.js';
import { PublicQueueService } from './public-queue.service.js';

const DEVICE_COOKIE = 'dowr_device';
const YEAR_MS = 365 * 24 * 3600 * 1000;
// Limits are per address, and a whole waiting room may share one Wi-Fi
const READ = { name: 'public-read', limit: 600, windowSeconds: 60 };
const ACT = { name: 'public-act', limit: 120, windowSeconds: 60 };

@Public()
@Controller('public')
export class PublicQueueController {
  constructor(
    private readonly queues: PublicQueueService,
    private readonly line: LineService,
    private readonly limits: RateLimitService,
    @Inject(ENV) private readonly env: ApiEnv,
  ) {}

  @RateLimit(READ)
  @Get('queues/:slug')
  list(@Param('slug') slug: string) {
    return this.queues.list(slug);
  }

  @RateLimit(READ)
  @Get('queue/:slug/:queue')
  get(@Param('slug') slug: string, @Param('queue') queueId: string, @Req() request: Request) {
    return this.queues.get(slug, queueId, visitorOf(request));
  }

  @RateLimit({ name: 'join', limit: 60, windowSeconds: 600 })
  @Post('queue/:queue/join')
  async join(
    @Param('queue') queueId: string,
    @Body(zod(joinSchema)) body: z.infer<typeof joinSchema>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const visitor = visitorOf(request);
    const deviceId = visitor.deviceId ?? randomToken();
    const result = await this.queues.join(queueId, body, { ...visitor, deviceId });
    response.cookie(DEVICE_COOKIE, deviceId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.env.PUBLIC_URL.startsWith('https:'),
      path: '/',
      maxAge: YEAR_MS,
    });
    return result;
  }

  @RateLimit(READ)
  @Get('ticket/:token')
  ticket(@Param('token') token: string) {
    return this.queues.ticket(token);
  }

  @RateLimit(ACT)
  @HttpCode(204)
  @Post('ticket/:token/push-subscribe')
  async subscribe(
    @Param('token') token: string,
    @Body(zod(pushSubscriptionSchema)) body: z.infer<typeof pushSubscriptionSchema>,
  ) {
    await this.queues.subscribe(token, body);
  }

  @RateLimit(ACT)
  @HttpCode(204)
  @Post('ticket/:token/feedback')
  async feedback(
    @Param('token') token: string,
    @Body(zod(feedbackSchema)) body: z.infer<typeof feedbackSchema>,
  ) {
    await this.queues.feedback(token, body);
  }

  @RateLimit(ACT)
  @HttpCode(204)
  @Post('ticket/:token/coming')
  async coming(@Param('token') token: string) {
    await this.line.coming(await this.queues.idOf(token));
  }

  @RateLimit(ACT)
  @HttpCode(204)
  @Post('ticket/:token/check-in')
  async checkIn(@Param('token') token: string, @Req() request: Request) {
    await this.queues.checkIn(token, visitorOf(request));
  }

  @RateLimit(ACT)
  @HttpCode(204)
  @Post('ticket/:token/delay')
  async delay(@Param('token') token: string) {
    const id = await this.queues.idOf(token);
    // A double tap must not cost four places
    await this.limits.hit('delay', id, 1, 10);
    await this.line.delay(id);
  }

  @RateLimit(ACT)
  @HttpCode(204)
  @Post('ticket/:token/cancel')
  async cancel(@Param('token') token: string) {
    await this.line.cancel(await this.queues.idOf(token));
  }
}

function visitorOf(request: Request) {
  const cookies = request.cookies as Record<string, string | undefined>;
  const deviceId = cookies[DEVICE_COOKIE];
  return {
    joinToken: cookies[JOIN_COOKIE],
    // Only values we could have made ourselves
    deviceId: deviceId && /^[\w-]{43}$/.test(deviceId) ? deviceId : undefined,
    platform: platformOf(request.get('user-agent') ?? ''),
  };
}

/** Only the kind of phone is kept, never the full text. */
function platformOf(userAgent: string): Platform {
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'IOS';
  return userAgent.includes('Android') ? 'ANDROID' : 'OTHER';
}
