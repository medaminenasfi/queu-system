import { type CanActivate, type ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { RateLimitService } from './rate-limit.service.js';

const KEY = 'rate-limit';
interface Options {
  name: string;
  limit: number;
  windowSeconds: number;
}

/** Limits a route per IP address. */
export const RateLimit = (options: Options) => SetMetadata(KEY, options);

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limits: RateLimitService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const options = this.reflector.get<Options | undefined>(KEY, context.getHandler());
    if (options) {
      const { ip } = context.switchToHttp().getRequest<Request>();
      await this.limits.hit(options.name, ip ?? 'unknown', options.limit, options.windowSeconds);
    }
    return true;
  }
}
