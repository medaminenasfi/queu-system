import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';

export const ACTIVE = ['CALLED', 'SERVING'] as const;
export const IN_QUEUE = ['WAITING', ...ACTIVE] as const;

/**
 * Locks are always taken in this order, so two actions can never block each other forever:
 * business → queues (by id) → counter → tickets.
 */
export async function lockQueues(db: Prisma.TransactionClient, ids: string[]) {
  for (const id of [...new Set(ids)].sort()) {
    await db.$queryRaw`SELECT id FROM "Queue" WHERE id = ${id} FOR UPDATE`;
  }
}

/** A busy shop makes many requests wait for the same row: give them time. */
export function transaction<T>(
  prisma: PrismaService,
  work: (db: Prisma.TransactionClient) => Promise<T>,
) {
  return prisma.$transaction(work, { maxWait: 10_000, timeout: 10_000 });
}
