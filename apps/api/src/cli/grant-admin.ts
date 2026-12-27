// Usage: node dist/cli/grant-admin.js person@example.com [--revoke]
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

const [email, flag] = process.argv.slice(2);
if (!email) throw new Error('Give the email of an existing account');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const isSuperAdmin = flag !== '--revoke';
const { count } = await prisma.user.updateMany({
  where: { email: email.toLowerCase() },
  data: { isSuperAdmin },
});
if (count === 1) {
  await prisma.auditLog.create({ data: { action: 'admin.granted', data: { isSuperAdmin } } });
}
console.log(count === 1 ? `Super admin: ${isSuperAdmin}` : 'No account has this email');
await prisma.$disconnect();
process.exitCode = count === 1 ? 0 : 1;
