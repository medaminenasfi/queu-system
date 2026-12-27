import { Inject, Injectable } from '@nestjs/common';
import {
  type DisplayDetails,
  effectivePlan,
  hasFeature,
  type Locale,
  type Urls,
} from '@dowr/shared';
import { AuditService } from '../audit/audit.service.js';
import type { CurrentMembership } from '../auth/auth.guard.js';
import { AppError } from '../common/app-error.js';
import { hashToken, randomToken } from '../common/tokens.js';
import { URLS } from '../config/config.tokens.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { LiveService } from './live.service.js';

/** The TV. Its secret link becomes a cookie, and works until a manager replaces or removes it. */
@Injectable()
export class DisplayService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly live: LiveService,
    private readonly realtime: RealtimeService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  /** The link is shown once. A new one disconnects the screens that used the old one. */
  async createLink(member: CurrentMembership, queueId: string) {
    const { business } = await this.find(queueId);
    assertPlan(business);
    const key = randomToken();
    await this.setKey(member, queueId, hashToken(key), 'display.linked');
    return { url: this.urls.display((business.languages[0] ?? 'fr') as Locale, key) };
  }

  async revoke(member: CurrentMembership, queueId: string) {
    await this.setKey(member, queueId, null, 'display.revoked');
  }

  /** The queue this key opens. */
  async open(key: string) {
    const displayKeyHash = hashToken(key);
    const queue = await this.prisma.queue.findUnique({ where: { displayKeyHash } });
    if (!queue) throw revoked();
    return queue.id;
  }

  async get(queueId: string, key: string | undefined): Promise<DisplayDetails> {
    if (!key || (await this.open(key)) !== queueId) throw revoked();
    const { business, displayKeyHash } = await this.find(queueId);
    assertPlan(business);
    return {
      display: await this.live.display(queueId),
      room: `display:${displayKeyHash}`,
      realtimeUrl: this.urls.realtime(),
    };
  }

  private find(id: string) {
    return this.prisma.queue.findUniqueOrThrow({ where: { id }, include: { business: true } });
  }

  private async setKey(
    { id: memberId, businessId }: CurrentMembership,
    queueId: string,
    displayKeyHash: string | null,
    action: string,
  ) {
    const old = await this.prisma.$transaction(async (db) => {
      const { displayKeyHash: old } = await db.queue.findUniqueOrThrow({ where: { id: queueId } });
      await db.queue.update({ where: { id: queueId }, data: { displayKeyHash } });
      await this.audit.log({ action, businessId, targetId: queueId, data: { memberId } }, db);
      return old;
    });
    if (old) this.realtime.closeRoom(`display:${old}`);
  }
}

function assertPlan(business: Parameters<typeof effectivePlan>[0]) {
  if (hasFeature(effectivePlan(business), 'display')) return;
  throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature: 'display' });
}
const revoked = () => new AppError(401, 'DISPLAY_REVOKED', 'This screen link no longer works');
