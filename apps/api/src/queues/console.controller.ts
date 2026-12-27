import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  callNextSchema,
  moveSchema,
  noteSchema,
  prioritySchema,
  recallSchema,
  transferSchema,
  walkInSchema,
} from '@dowr/shared';
import type { z } from 'zod';
import { type CurrentMembership, Member, Roles } from '../auth/auth.guard.js';
import { zod } from '../common/zod.pipe.js';
import type { Ticket } from '../generated/prisma/client.js';
import { LineService } from './line.service.js';
import { LiveService } from './live.service.js';

/** The staff console. Every answer is small: the full state arrives by WebSocket or `live`. */
@Roles('OWNER', 'MANAGER', 'STAFF')
@Controller()
export class ConsoleController {
  constructor(
    private readonly line: LineService,
    private readonly live: LiveService,
  ) {}

  @Get('queues/:queueId/live')
  state(@Param('queueId') queueId: string) {
    return this.live.queue(queueId);
  }

  @HttpCode(200)
  @Post('queues/:queueId/call-next')
  async callNext(
    @Member() member: CurrentMembership,
    @Param('queueId') queueId: string,
    @Body(zod(callNextSchema)) { counterId }: z.infer<typeof callNextSchema>,
  ) {
    const ticket = await this.line.callNext(queueId, counterId, member.id);
    return { ticket: ticket && summary(ticket) };
  }

  @Post('queues/:queueId/tickets')
  async addWalkIn(
    @Param('queueId') queueId: string,
    @Body(zod(walkInSchema)) body: z.infer<typeof walkInSchema>,
  ) {
    return summary(await this.line.join(queueId, body, { source: 'STAFF' }));
  }

  @HttpCode(200)
  @Post('tickets/:ticketId/arrived')
  async arrived(@Member() member: CurrentMembership, @Param('ticketId') id: string) {
    return summary(await this.line.arrived(id, member.id));
  }

  @HttpCode(200)
  @Post('tickets/:ticketId/served')
  async served(@Param('ticketId') id: string) {
    return summary(await this.line.served(id));
  }

  @HttpCode(200)
  @Post('tickets/:ticketId/no-show')
  async noShow(@Member() member: CurrentMembership, @Param('ticketId') id: string) {
    return summary(await this.line.noShow(id, member.id));
  }

  @HttpCode(204)
  @Patch('tickets/:ticketId/note')
  async note(
    @Param('ticketId') id: string,
    @Body(zod(noteSchema)) { note }: z.infer<typeof noteSchema>,
  ) {
    await this.line.note(id, note);
  }

  @HttpCode(204)
  @Post('tickets/:ticketId/priority')
  async priority(
    @Member() member: CurrentMembership,
    @Param('ticketId') id: string,
    @Body(zod(prioritySchema)) { isPriority }: z.infer<typeof prioritySchema>,
  ) {
    await this.line.setPriority(member, id, isPriority);
  }

  @HttpCode(204)
  @Post('tickets/:ticketId/move')
  async move(
    @Member() member: CurrentMembership,
    @Param('ticketId') id: string,
    @Body(zod(moveSchema)) { afterId }: z.infer<typeof moveSchema>,
  ) {
    await this.line.move(member, id, afterId);
  }

  @HttpCode(204)
  @Post('tickets/:ticketId/check-in')
  async checkIn(@Param('ticketId') id: string) {
    await this.line.checkIn(id);
  }

  @HttpCode(200)
  @Post('tickets/:ticketId/transfer')
  async transfer(
    @Member() member: CurrentMembership,
    @Param('ticketId') id: string,
    @Body(zod(transferSchema)) body: z.infer<typeof transferSchema>,
  ) {
    return summary(await this.line.transfer(member, id, body));
  }

  @HttpCode(200)
  @Post('tickets/:ticketId/recall')
  async recall(
    @Member() member: CurrentMembership,
    @Param('ticketId') id: string,
    @Body(zod(recallSchema)) { counterId }: z.infer<typeof recallSchema>,
  ) {
    return summary(await this.line.recall(id, counterId, member.id));
  }
}

const summary = ({ id, displayCode, status, counterId }: Ticket) => ({
  id,
  code: displayCode,
  status,
  counterId,
});
