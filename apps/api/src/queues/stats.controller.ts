import { Controller, Get, Param, Query } from '@nestjs/common';
import { statsQuerySchema } from '@dowr/shared';
import type { z } from 'zod';
import { Roles } from '../auth/auth.guard.js';
import { zod } from '../common/zod.pipe.js';
import { StatsService } from './stats.service.js';

type StatsQuery = z.infer<typeof statsQuerySchema>;

@Roles('OWNER', 'MANAGER')
@Controller('businesses/:businessId')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('stats/overview')
  overview(@Param('businessId') id: string, @Query(zod(statsQuerySchema)) { range }: StatsQuery) {
    return this.stats.overview(id, range);
  }

  @Get('stats/wait-times')
  days(@Param('businessId') id: string, @Query(zod(statsQuerySchema)) { range }: StatsQuery) {
    return this.stats.days(id, range);
  }

  @Get('stats/heatmap')
  hours(@Param('businessId') id: string, @Query(zod(statsQuerySchema)) { range }: StatsQuery) {
    return this.stats.hours(id, range);
  }

  @Get('feedback')
  feedback(@Param('businessId') id: string) {
    return this.stats.feedback(id);
  }
}
