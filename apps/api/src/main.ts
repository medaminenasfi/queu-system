import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { ApiEnv } from '@dowr/shared';
import { AppModule } from './app.module.js';
import { ENV } from './config/config.tokens.js';
import { setupApp } from './setup-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
setupApp(app);
await app.listen(app.get<ApiEnv>(ENV).API_PORT);
