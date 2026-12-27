import { Controller, Get, Header, Param, Query, Res } from '@nestjs/common';
import { exportQuerySchema, statsQuerySchema } from '@dowr/shared';
import type { Response } from 'express';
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
  overview(
    @Param('businessId') id: string,
    @Query(zod(statsQuerySchema)) { range, branch }: StatsQuery,
  ) {
    return this.stats.overview(id, range, branch);
  }

  @Get('stats/wait-times')
  days(
    @Param('businessId') id: string,
    @Query(zod(statsQuerySchema)) { range, branch }: StatsQuery,
  ) {
    return this.stats.days(id, range, branch);
  }

  @Get('stats/heatmap')
  hours(
    @Param('businessId') id: string,
    @Query(zod(statsQuerySchema)) { range, branch }: StatsQuery,
  ) {
    return this.stats.hours(id, range, branch);
  }

  @Get('stats/staff')
  staff(@Param('businessId') id: string, @Query(zod(statsQuerySchema)) query: StatsQuery) {
    return this.stats.staff(id, query.range, query.branch);
  }

  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Get('stats/export')
  async export(
    @Param('businessId') id: string,
    @Query(zod(exportQuerySchema)) { range, locale, branch }: z.infer<typeof exportQuerySchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const csv = await this.stats.csv(id, range, locale, branch);
    response.attachment(`dowr-${range}.csv`);
    return csv;
  }

  @Get('feedback')
  feedback(@Param('businessId') id: string) {
    return this.stats.feedback(id);
  }
}
