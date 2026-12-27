import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

export async function createApp(customize?: (builder: TestingModuleBuilder) => void) {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  customize?.(builder);
  const module = await builder.compile();
  const app = module.createNestApplication<NestExpressApplication>({ logger: ['error'] });
  setupApp(app);
  await app.init();
  return app;
}
