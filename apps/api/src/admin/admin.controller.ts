import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  addCreditsSchema,
  type AdminBusiness,
  changePlanSchema,
  effectivePlan,
  type PlanChangeSummary,
} from '@dowr/shared';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { CurrentUser, SuperAdmin } from '../auth/auth.guard.js';
import type { AuthUser } from '../auth/session.service.js';
import { zod } from '../common/zod.pipe.js';
import { CreditsService } from '../plans/credits.service.js';
import { PlansService } from '../plans/plans.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const PAGE = 50;
const listSchema = z.object({
  search: z.string().trim().max(100).default(''),
  cursor: z.string().max(40).optional(),
});

@SuperAdmin()
@Controller('admin/businesses')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly credits: CreditsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async list(@Query(zod(listSchema)) { search, cursor }: z.infer<typeof listSchema>) {
    const contains = { contains: search, mode: 'insensitive' as const };
    const rows = await this.prisma.business.findMany({
      where: search
        ? {
            OR: [
              { name: contains },
              { slug: contains },
              { members: { some: { role: 'OWNER', user: { email: contains } } } },
            ],
          }
        : {},
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      include: {
        members: { where: { role: 'OWNER' }, select: { user: { select: { email: true } } } },
        _count: { select: { members: true } },
      },
    });
    const items = rows.slice(0, PAGE).map((row): AdminBusiness => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      ownerEmail: row.members[0]?.user.email ?? null,
      members: row._count.members,
      plan: effectivePlan(row),
      planUntil: row.planUntil?.toISOString() ?? null,
      smsCredits: row.smsCredits,
      createdAt: row.createdAt.toISOString(),
    }));
    return { items, nextCursor: rows.length > PAGE ? items.at(-1)!.id : null };
  }

  @Get(':id/plan-changes')
  async history(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.audit.log({ action: 'admin.business.viewed', userId: user.id, businessId: id });
    const rows = await this.prisma.planChange.findMany({
      where: { businessId: id },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row): PlanChangeSummary => ({
      id: row.id,
      plan: row.plan,
      validUntil: row.validUntil?.toISOString() ?? null,
      amountTnd: row.amountTnd?.toFixed(3) ?? null,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  @HttpCode(204)
  @Post(':id/credits')
  async addCredits(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zod(addCreditsSchema)) body: z.infer<typeof addCreditsSchema>,
  ) {
    await this.credits.add(user.id, id, body);
  }

  @HttpCode(204)
  @Post(':id/plan')
  async changePlan(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zod(changePlanSchema)) body: z.infer<typeof changePlanSchema>,
  ) {
    await this.plans.change(user.id, id, body);
  }
}
