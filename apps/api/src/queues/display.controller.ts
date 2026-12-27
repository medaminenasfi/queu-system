import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { type ApiEnv, displaySessionSchema } from '@dowr/shared';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { type CurrentMembership, Member, Public, Roles } from '../auth/auth.guard.js';
import { zod } from '../common/zod.pipe.js';
import { ENV } from '../config/config.tokens.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { DisplayService } from './display.service.js';

/** One cookie per queue: a computer may show several screens. */
const cookieOf = (queueId: string) => `dowr_display_${queueId}`;
const YEAR_MS = 365 * 24 * 3600 * 1000;

@Roles('OWNER', 'MANAGER')
@Controller('queues/:queueId/display-key')
export class DisplayKeyController {
  constructor(private readonly displays: DisplayService) {}

  @Post()
  create(@Member() member: CurrentMembership, @Param('queueId') queueId: string) {
    return this.displays.createLink(member, queueId);
  }

  @HttpCode(204)
  @Delete()
  async revoke(@Member() member: CurrentMembership, @Param('queueId') queueId: string) {
    await this.displays.revoke(member, queueId);
  }
}

@Public()
@Controller('display')
export class DisplayController {
  constructor(
    private readonly displays: DisplayService,
    @Inject(ENV) private readonly env: ApiEnv,
  ) {}

  @RateLimit({ name: 'display-session', limit: 30, windowSeconds: 600 })
  @HttpCode(200)
  @Post('session')
  async open(
    @Body(zod(displaySessionSchema)) { key }: z.infer<typeof displaySessionSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const queueId = await this.displays.open(key);
    response.cookie(cookieOf(queueId), key, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.env.PUBLIC_URL.startsWith('https:'),
      path: '/',
      maxAge: YEAR_MS,
    });
    return { queueId };
  }

  @RateLimit({ name: 'public-read', limit: 600, windowSeconds: 60 })
  @Get(':queue')
  get(@Param('queue') queueId: string, @Req() request: Request) {
    const cookies = request.cookies as Record<string, string | undefined>;
    return this.displays.get(queueId, cookies[cookieOf(queueId)]);
  }
}
