import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { createBranchSchema, updateBranchSchema } from '@dowr/shared';
import type { z } from 'zod';
import { type CurrentMembership, Member, Roles } from '../auth/auth.guard.js';
import { zod } from '../common/zod.pipe.js';
import { BranchesService } from './branches.service.js';

@Roles('OWNER')
@Controller()
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Roles('OWNER', 'MANAGER')
  @Get('businesses/:businessId/branches')
  list(@Param('businessId') businessId: string) {
    return this.branches.list(businessId);
  }

  @Post('businesses/:businessId/branches')
  create(
    @Member() member: CurrentMembership,
    @Param('businessId') _: string,
    @Body(zod(createBranchSchema)) body: z.infer<typeof createBranchSchema>,
  ) {
    return this.branches.create(member, body);
  }

  @Patch('branches/:branchId')
  update(
    @Member() member: CurrentMembership,
    @Param('branchId') id: string,
    @Body(zod(updateBranchSchema)) body: z.infer<typeof updateBranchSchema>,
  ) {
    return this.branches.update(member, id, body);
  }

  @HttpCode(204)
  @Delete('branches/:branchId')
  async remove(@Member() member: CurrentMembership, @Param('branchId') id: string) {
    await this.branches.remove(member, id);
  }
}
