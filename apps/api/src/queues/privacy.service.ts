import { Injectable, Logger } from '@nestjs/common';
import { JobsService } from '../jobs/jobs.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const RETENTION_DAYS = 30;
const HOUR_MS = 3600 * 1000;

/** Erases customers' personal data 30 days after their visit. The numbers stay, for statistics. */
@Injectable()
export class PrivacyService {
  private readonly logger = new Logger('Privacy');

  constructor(
    private readonly prisma: PrismaService,
    jobs: JobsService,
  ) {
    // Every hour rather than once a day: a server that was off at that moment catches up
    jobs.every('anonymise', HOUR_MS, () => this.anonymise());
  }

  async anonymise(now = new Date()) {
    const limit = new Date(now.getTime() - RETENTION_DAYS * 24 * HOUR_MS);
    const [, , tickets] = await this.prisma.$transaction([
      this.prisma.pushSubscription.deleteMany({
        where: { ticket: { serviceDate: { lte: limit } } },
      }),
      this.prisma.feedback.updateMany({
        where: { createdAt: { lte: limit }, comment: { not: null } },
        data: { comment: null },
      }),
      this.prisma.ticket.updateMany({
        // A note may have been written on an old ticket after it was erased
        where: {
          serviceDate: { lte: limit },
          OR: [{ anonymizedAt: null }, { note: { not: null } }],
        },
        data: {
          customerName: null,
          phone: null,
          deviceId: null,
          answer: null,
          note: null,
          anonymizedAt: now,
        },
      }),
    ]);
    if (tickets.count > 0) this.logger.log(`Erased the personal data of ${tickets.count} tickets`);
    return tickets.count;
  }
}
