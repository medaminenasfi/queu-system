import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` runs at install time, before any environment exists
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
