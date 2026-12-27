import { Inject, Injectable } from '@nestjs/common';
import {
  type BusinessDetails,
  type createBusinessSchema,
  type CreditDetails,
  effectivePlan,
  hasFeature,
  type inviteMemberSchema,
  type Locale,
  type MemberSummary,
  type OpeningHours,
  type Role,
  type updateBusinessSchema,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { AuthService, isUniqueViolation } from '../auth/auth.service.js';
import { AppError } from '../common/app-error.js';
import { URLS } from '../config/config.tokens.js';
import { type Business, Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { CreditsService } from '../plans/credits.service.js';
import { PlansService } from '../plans/plans.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { slugify } from './slug.js';

const INVITE_SECONDS = 7 * 24 * 3600;

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly mail: MailService,
    private readonly plans: PlansService,
    private readonly realtime: RealtimeService,
    private readonly creditEntries: CreditsService,
    private readonly notifications: NotificationsService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  async create(userId: string, { name, language }: z.infer<typeof createBusinessSchema>) {
    for (let attempt = 0; ; attempt++) {
      try {
        const business = await this.prisma.business.create({
          data: {
            name,
            slug: slugify(name, attempt > 0),
            languages: [language],
            members: { create: { userId, role: 'OWNER' } },
            branches: { create: { name } },
          },
        });
        await this.audit.log({ action: 'business.created', userId, businessId: business.id });
        return toDetails(business);
      } catch (error) {
        if (!isUniqueViolation(error) || attempt >= 4) throw error;
      }
    }
  }

  async get(id: string) {
    return toDetails(await this.prisma.business.findUniqueOrThrow({ where: { id } }));
  }

  async update(userId: string, id: string, input: z.infer<typeof updateBusinessSchema>) {
    const { openingHours, ...rest } = input;
    const current = await this.prisma.business.findUniqueOrThrow({ where: { id } });
    const paid = {
      themeColor: 'colors',
      googleReviewUrl: 'thanks',
      hideBranding: 'branding',
    } as const;
    for (const key of ['themeColor', 'googleReviewUrl', 'hideBranding'] as const) {
      const feature = paid[key];
      const isNew = input[key] && input[key] !== current[key];
      if (isNew && !hasFeature(effectivePlan(current), feature)) {
        throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature });
      }
    }
    const business = await this.prisma.business.update({
      where: { id },
      data: {
        ...rest,
        ...(openingHours !== undefined && { openingHours: openingHours ?? Prisma.DbNull }),
      },
    });
    const data = { fields: Object.keys(input) };
    await this.audit.log({ action: 'business.updated', userId, businessId: id, data });
    return toDetails(business);
  }

  async credits(businessId: string): Promise<CreditDetails> {
    const [{ smsCredits }, inUse, entries] = await Promise.all([
      this.prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
      this.prisma.queue.count({
        where: { businessId, OR: [{ smsAlmost: true }, { smsCalled: true }] },
      }),
      this.creditEntries.history(businessId),
    ]);
    const available = this.notifications.has('SMS') || this.notifications.has('WHATSAPP');
    return { balance: smsCredits, available, inUse: inUse > 0, entries };
  }

  async listMembers(businessId: string): Promise<MemberSummary[]> {
    const members = await this.prisma.member.findMany({
      where: { businessId },
      orderBy: { createdAt: 'asc' },
      include: { user: true },
    });
    return members.map(({ id, role, user }) => ({
      id,
      role,
      name: user.name,
      email: user.email,
      pending: user.passwordHash === null,
    }));
  }

  /** New people get a link to choose a password. People with an account are added directly. */
  async invite(userId: string, businessId: string, input: z.infer<typeof inviteMemberSchema>) {
    const { email, name, role } = input;
    const inviter = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const result = await this.prisma.$transaction(async (db) => {
      const business = await db.business.findUniqueOrThrow({ where: { id: businessId } });
      await this.plans.assertRoom(db, businessId, 'members', (tx) =>
        tx.member.count({ where: { businessId } }),
      );
      const user = await db.user.upsert({
        where: { email },
        update: {},
        create: { email, name, locale: inviter.locale },
      });
      const existing = await db.member.findUnique({
        where: { userId_businessId: { userId: user.id, businessId } },
      });
      if (existing) throw new AppError(409, 'ALREADY_MEMBER', 'Already in the team');
      const member = await db.member.create({ data: { userId: user.id, businessId, role } });
      const token = user.passwordHash
        ? null
        : await this.auth.createPasswordLink(user.id, INVITE_SECONDS, db);
      await this.audit.log(
        { action: 'member.added', userId, businessId, targetId: member.id, data: { role } },
        db,
      );
      return { business, user, token };
    });

    const { business, user, token } = result;
    const to = { email, locale: user.locale };
    if (token) {
      this.mail.send('invite', to, this.auth.passwordUrl(user.locale, token), business.name);
    } else {
      this.mail.send('added', to, this.urls.app(user.locale as Locale), business.name);
    }
  }

  async changeRole(userId: string, businessId: string, memberId: string, role: Role) {
    await this.editMember(businessId, memberId, async (db) => {
      await db.member.update({ where: { id: memberId }, data: { role } });
      await this.audit.log(
        { action: 'member.role', userId, businessId, targetId: memberId, data: { role } },
        db,
      );
    });
  }

  async removeMember(userId: string, businessId: string, memberId: string) {
    const member = await this.editMember(businessId, memberId, async (db) => {
      await db.member.delete({ where: { id: memberId } });
      await this.audit.log(
        { action: 'member.removed', userId, businessId, targetId: memberId },
        db,
      );
    });
    const queues = await this.prisma.queue.findMany({ where: { businessId } });
    const rooms = [`business:${businessId}`, ...queues.map((queue) => `queue:${queue.id}`)];
    for (const room of rooms) this.realtime.evict(member.userId, room);
  }

  private async editMember(
    businessId: string,
    memberId: string,
    edit: (db: Prisma.TransactionClient) => Promise<void>,
  ) {
    return this.prisma.$transaction(async (db) => {
      const member = await db.member.findUnique({ where: { id: memberId, businessId } });
      if (!member) throw new AppError(404, 'NOT_FOUND', 'Member not found');
      if (member.role === 'OWNER') {
        throw new AppError(409, 'OWNER_PROTECTED', 'The owner cannot be changed or removed');
      }
      await edit(db);
      return member;
    });
  }
}

function toDetails(business: Business): BusinessDetails {
  const { id, name, slug, logoUrl, address, timezone, themeColor, googleReviewUrl, hideBranding } =
    business;
  return {
    id,
    name,
    slug,
    logoUrl,
    address,
    timezone,
    themeColor,
    googleReviewUrl,
    hideBranding,
    languages: business.languages as Locale[],
    openingHours: business.openingHours as OpeningHours | null,
    plan: effectivePlan(business),
    planUntil: business.planUntil?.toISOString() ?? null,
  };
}
