import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  changeRoleSchema,
  createBusinessSchema,
  inviteMemberSchema,
  updateBusinessSchema,
} from '@dowr/shared';
import type { z } from 'zod';
import { CurrentUser, Roles } from '../auth/auth.guard.js';
import type { AuthUser } from '../auth/session.service.js';
import { zod } from '../common/zod.pipe.js';
import { PlansService } from '../plans/plans.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { BusinessesService } from './businesses.service.js';

@Controller('businesses')
export class BusinessesController {
  constructor(
    private readonly businesses: BusinessesService,
    private readonly limits: RateLimitService,
    private readonly plans: PlansService,
  ) {}

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body(zod(createBusinessSchema)) body: z.infer<typeof createBusinessSchema>,
  ) {
    await this.limits.hit('create-business', user.id, 5, 24 * 3600);
    return this.businesses.create(user.id, body);
  }

  @Roles('OWNER', 'MANAGER', 'STAFF')
  @Get(':businessId')
  get(@Param('businessId') businessId: string) {
    return this.businesses.get(businessId);
  }

  @Roles('OWNER')
  @Patch(':businessId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @Body(zod(updateBusinessSchema)) body: z.infer<typeof updateBusinessSchema>,
  ) {
    return this.businesses.update(user.id, businessId, body);
  }

  @Roles('OWNER')
  @Get(':businessId/usage')
  usage(@Param('businessId') businessId: string) {
    return this.plans.usage(businessId);
  }

  @Roles('OWNER')
  @Get(':businessId/credits')
  credits(@Param('businessId') businessId: string) {
    return this.businesses.credits(businessId);
  }

  @Roles('OWNER')
  @Get(':businessId/members')
  members(@Param('businessId') businessId: string) {
    return this.businesses.listMembers(businessId);
  }

  @Roles('OWNER')
  @HttpCode(204)
  @Post(':businessId/members')
  async invite(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @Body(zod(inviteMemberSchema)) body: z.infer<typeof inviteMemberSchema>,
  ) {
    await this.limits.hit('invite', businessId, 30, 24 * 3600);
    await this.businesses.invite(user.id, businessId, body);
  }

  @Roles('OWNER')
  @HttpCode(204)
  @Patch(':businessId/members/:memberId')
  async changeRole(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @Param('memberId') memberId: string,
    @Body(zod(changeRoleSchema)) body: z.infer<typeof changeRoleSchema>,
  ) {
    await this.businesses.changeRole(user.id, businessId, memberId, body.role);
  }

  @Roles('OWNER')
  @HttpCode(204)
  @Delete(':businessId/members/:memberId')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @Param('memberId') memberId: string,
  ) {
    await this.businesses.removeMember(user.id, businessId, memberId);
  }
}
