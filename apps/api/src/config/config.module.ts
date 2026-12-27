import { Global, Module } from '@nestjs/common';
import { apiEnvSchema, createUrls, parseEnv } from '@dowr/shared';
import { ENV, URLS } from './config.tokens.js';

const env = parseEnv(apiEnvSchema, process.env);

@Global()
@Module({
  providers: [
    { provide: ENV, useValue: env },
    { provide: URLS, useValue: createUrls(env) },
  ],
  exports: [ENV, URLS],
})
export class ConfigModule {}
