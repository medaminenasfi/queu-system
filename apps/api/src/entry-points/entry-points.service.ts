import { randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  type createEntryPointSchema,
  effectivePlan,
  type EntryPointSummary,
  hasFeature,
  type Locale,
  type PublicBusiness,
  type ScanResult,
  type TargetType,
  type updateEntryPointSchema,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { isUniqueViolation } from '../auth/auth.service.js';
import { AppError } from '../common/app-error.js';
import { URLS } from '../config/config.tokens.js';
import type { Business, EntryPoint } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { JoinSessionService } from './join-session.service.js';
import { TargetRegistry } from './target-registry.js';

// No 0/O, 1/I/L: codes may be typed by hand
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

@Injectable()
export class EntryPointsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly targets: TargetRegistry,
    private readonly joinSessions: JoinSessionService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  async list(businessId: string) {
    const rows = await this.prisma.entryPoint.findMany({
      where: { businessId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.toSummary(row));
  }

  async create(businessId: string, input: z.infer<typeof createEntryPointSchema>) {
    await this.checkTarget(businessId, input.targetType, input.targetId);
    for (let attempt = 0; ; attempt++) {
      try {
        const data = { ...input, businessId, code: newCode() };
        return this.toSummary(await this.prisma.entryPoint.create({ data }));
      } catch (error) {
        if (!isUniqueViolation(error) || attempt >= 4) throw error;
      }
    }
  }

  /** The code never changes: printed posters and written tags keep working. */
  async update(businessId: string, id: string, input: z.infer<typeof updateEntryPointSchema>) {
    const current = await this.prisma.entryPoint.findUnique({ where: { id, businessId } });
    if (!current) throw new AppError(404, 'NOT_FOUND', 'Entry point not found');
    const next = { ...current, ...input };
    await this.checkTarget(businessId, next.targetType as TargetType, next.targetId);
    return this.toSummary(
      await this.prisma.entryPoint.update({ where: { id, businessId }, data: input }),
    );
  }

  async scan(code: string): Promise<ScanResult> {
    const where = { code: code.toUpperCase() };
    const [found] = await this.prisma.entryPoint.updateManyAndReturn({
      where,
      data: { scans: { increment: 1 } },
      include: { business: true },
    });
    if (!found) throw new AppError(404, 'NOT_FOUND', 'Unknown code');
    return {
      slug: found.business.slug,
      languages: found.business.languages as Locale[],
      targetType: found.targetType as TargetType,
      targetId: found.targetId,
      joinToken: await this.joinSessions.create({
        businessId: found.businessId,
        source: found.type === 'NFC' ? 'NFC' : 'QR',
      }),
    };
  }

  private async checkTarget(businessId: string, type: TargetType, id: string | null) {
    if (!(await this.targets.isValid(businessId, type, id))) {
      throw new AppError(400, 'BAD_TARGET', 'This target does not exist');
    }
  }

  private toSummary(row: EntryPoint): EntryPointSummary {
    return {
      id: row.id,
      type: row.type as EntryPointSummary['type'],
      label: row.label,
      url: this.urls.entryPoint(row.code),
      targetType: row.targetType as TargetType,
      targetId: row.targetId,
      scans: row.scans,
    };
  }
}

/** Everything a visitor may know about a business. */
export function toPublicBusiness(business: Business): PublicBusiness {
  const { name, slug, logoUrl, languages, themeColor, hideBranding } = business;
  const plan = effectivePlan(business);
  const color = hasFeature(plan, 'colors') ? themeColor : null;
  const branding = !(hideBranding && hasFeature(plan, 'branding'));
  return { name, slug, logoUrl, languages: languages as Locale[], color, branding };
}
