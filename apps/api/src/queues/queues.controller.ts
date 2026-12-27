import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  createCounterSchema,
  createQueueSchema,
  createServiceSchema,
  updateCounterSchema,
  updateQueueSchema,
  updateServiceSchema,
} from '@dowr/shared';
import type { z } from 'zod';
import { type CurrentMembership, Member, Roles } from '../auth/auth.guard.js';
import { zod } from '../common/zod.pipe.js';
import { QueuesService } from './queues.service.js';

@Roles('OWNER', 'MANAGER')
@Controller()
export class QueuesController {
  constructor(private readonly queues: QueuesService) {}

  // Staff need the list to choose a queue and a counter
  @Roles('OWNER', 'MANAGER', 'STAFF')
  @Get('businesses/:businessId/queues')
  list(@Param('businessId') businessId: string) {
    return this.queues.list(businessId);
  }

  @Post('businesses/:businessId/queues')
  create(
    @Member() member: CurrentMembership,
    @Body(zod(createQueueSchema)) body: z.infer<typeof createQueueSchema>,
  ) {
    return this.queues.create(member, body);
  }

  @Patch('queues/:queueId')
  update(
    @Member() member: CurrentMembership,
    @Param('queueId') id: string,
    @Body(zod(updateQueueSchema)) body: z.infer<typeof updateQueueSchema>,
  ) {
    return this.queues.update(member, id, body);
  }

  @Roles('OWNER', 'MANAGER', 'STAFF')
  @HttpCode(204)
  @Post('queues/:queueId/open')
  open(@Member() member: CurrentMembership, @Param('queueId') id: string) {
    return this.queues.setState(member, id, 'OPEN');
  }

  @Roles('OWNER', 'MANAGER', 'STAFF')
  @HttpCode(204)
  @Post('queues/:queueId/pause')
  pause(@Member() member: CurrentMembership, @Param('queueId') id: string) {
    return this.queues.setState(member, id, 'PAUSED');
  }

  @Roles('OWNER', 'MANAGER', 'STAFF')
  @HttpCode(204)
  @Post('queues/:queueId/close')
  close(@Member() member: CurrentMembership, @Param('queueId') id: string) {
    return this.queues.setState(member, id, 'CLOSED');
  }

  @Post('queues/:queueId/services')
  addService(
    @Member() member: CurrentMembership,
    @Param('queueId') queueId: string,
    @Body(zod(createServiceSchema)) body: z.infer<typeof createServiceSchema>,
  ) {
    return this.queues.addService(member, queueId, body);
  }

  @Patch('services/:serviceId')
  updateService(
    @Member() member: CurrentMembership,
    @Param('serviceId') id: string,
    @Body(zod(updateServiceSchema)) body: z.infer<typeof updateServiceSchema>,
  ) {
    return this.queues.updateService(member, id, body);
  }

  @Post('businesses/:businessId/counters')
  addCounter(
    @Member() member: CurrentMembership,
    @Body(zod(createCounterSchema)) body: z.infer<typeof createCounterSchema>,
  ) {
    return this.queues.addCounter(member, body);
  }

  @Patch('counters/:counterId')
  updateCounter(
    @Member() member: CurrentMembership,
    @Param('counterId') id: string,
    @Body(zod(updateCounterSchema)) body: z.infer<typeof updateCounterSchema>,
  ) {
    return this.queues.updateCounter(member, id, body);
  }
}
