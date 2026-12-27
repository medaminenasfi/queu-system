import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface Entry {
  action: string;
  userId?: string;
  businessId?: string;
  targetId?: string;
  /** Never put personal data here. */
  data?: Prisma.InputJsonObject;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: Entry, db: Prisma.TransactionClient = this.prisma) {
    await db.auditLog.create({ data: entry });
  }
}
