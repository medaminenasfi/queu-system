import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { createEntryPointSchema, updateEntryPointSchema } from '@dowr/shared';
import type { z } from 'zod';
import { Public, Roles } from '../auth/auth.guard.js';
import { zod } from '../common/zod.pipe.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { PosterService } from './poster.service.js';
import { EntryPointsService } from './entry-points.service.js';

@Roles('OWNER', 'MANAGER')
@Controller('businesses/:businessId/entry-points')
export class EntryPointsController {
  constructor(
    private readonly entryPoints: EntryPointsService,
    private readonly limits: RateLimitService,
    private readonly posters: PosterService,
  ) {}

  @Get()
  list(@Param('businessId') businessId: string) {
    return this.entryPoints.list(businessId);
  }

  @Post()
  async create(
    @Param('businessId') businessId: string,
    @Body(zod(createEntryPointSchema)) body: z.infer<typeof createEntryPointSchema>,
  ) {
    await this.limits.hit('entry-point', businessId, 50, 24 * 3600);
    return this.entryPoints.create(businessId, body);
  }

  @Get(':entryPointId/poster.pdf')
  async poster(@Param('businessId') businessId: string, @Param('entryPointId') id: string) {
    await this.limits.hit('poster', businessId, 30, 600);
    const { code, pdf } = await this.posters.create(businessId, id);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="dowr-${code}.pdf"`,
    });
  }

  @Patch(':entryPointId')
  update(
    @Param('businessId') businessId: string,
    @Param('entryPointId') id: string,
    @Body(zod(updateEntryPointSchema)) body: z.infer<typeof updateEntryPointSchema>,
  ) {
    return this.entryPoints.update(businessId, id, body);
  }
}

@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly entryPoints: EntryPointsService) {}

  // Generous: a whole waiting room may share one Wi-Fi address
  @RateLimit({ name: 'scan', limit: 120, windowSeconds: 60 })
  @HttpCode(200)
  @Post('entry-points/:code/scan')
  scan(@Param('code') code: string) {
    return this.entryPoints.scan(code);
  }
}
