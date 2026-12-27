import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role, Urls } from '@dowr/shared';
import type { Request } from 'express';
import { AppError } from '../common/app-error.js';
import { URLS } from '../config/config.tokens.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ACCESS_COOKIE, type AuthUser, SessionService } from './session.service.js';

export interface CurrentMembership {
  id: string;
  businessId: string;
  role: Role;
}
export interface AppRequest extends Request {
  user?: AuthUser;
  member?: CurrentMembership;
}

const PUBLIC = 'public';
const ROLES = 'roles';
const SUPER_ADMIN = 'super-admin';
/** Every route needs a login unless it is marked with this. */
export const Public = () => SetMetadata(PUBLIC, true);
/** Required on every route about a business (see OWNERS): which members may use it. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** Only Dowr's own administrators. */
export const SuperAdmin = () => SetMetadata(SUPER_ADMIN, true);

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { user } = context.switchToHttp().getRequest<AppRequest>();
  if (!user) throw new Error('@CurrentUser() used on a public route');
  return user;
});

/** The user's membership of the business this route is about. Use its `businessId` in queries. */
export const Member = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { member } = context.switchToHttp().getRequest<AppRequest>();
  if (!member) throw new Error('@Member() used on a route without a business');
  return member;
});

/** Finds the business that owns a route parameter. */
const OWNERS: Record<string, (db: PrismaService, id: string) => Promise<string | undefined>> = {
  businessId: async (_db, id) => id,
  queueId: async (db, id) => (await db.queue.findUnique({ where: { id } }))?.businessId,
  counterId: async (db, id) => (await db.counter.findUnique({ where: { id } }))?.businessId,
  serviceId: async (db, id) =>
    (await db.service.findUnique({ where: { id }, include: { queue: true } }))?.queue.businessId,
  branchId: async (db, id) => (await db.branch.findUnique({ where: { id } }))?.businessId,
  slideId: async (db, id) => (await db.slide.findUnique({ where: { id } }))?.businessId,
  ticketId: async (db, id) =>
    (await db.ticket.findUnique({ where: { id }, include: { queue: true } }))?.queue.businessId,
};

/** Runs before every route: origin, then login, then membership and role. */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly origins: Set<string>;

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    @Inject(URLS) urls: Urls,
  ) {
    this.origins = new Set(urls.webOrigins());
  }

  async canActivate(context: ExecutionContext) {
    // WebSocket messages have their own checks
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<AppRequest>();
    this.checkOrigin(request);

    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;

    const cookies = request.cookies as Record<string, string | undefined>;
    const user = await this.sessions.authenticate(cookies[ACCESS_COOKIE]);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Log in first');
    request.user = user;

    if (this.reflector.getAllAndOverride<boolean>(SUPER_ADMIN, targets) && !user.isSuperAdmin) {
      throw new AppError(404, 'NOT_FOUND', 'Not found');
    }

    const owned = Object.keys(request.params).filter((name) => name in OWNERS);
    if (owned.length > 0) {
      const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
      if (!roles) throw new Error('A route about a business must declare @Roles()');
      if (owned.length > 1) throw new Error('Use one owned parameter per route');
      const name = owned[0]!;
      const businessId = await OWNERS[name]!(this.prisma, String(request.params[name]));
      request.member = await this.checkMembership(user.id, businessId, roles);
    }
    return true;
  }

  /** Stops other websites from sending requests with the user's cookies. */
  private checkOrigin(request: AppRequest) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
    const { origin } = request.headers;
    if (origin && !this.origins.has(origin)) {
      throw new AppError(403, 'BAD_ORIGIN', 'Origin not allowed');
    }
  }

  private async checkMembership(userId: string, businessId: string | undefined, roles: Role[]) {
    const member =
      businessId &&
      (await this.prisma.member.findUnique({
        where: { userId_businessId: { userId, businessId } },
      }));
    // Same answer as something that doesn't exist
    if (!member) throw new AppError(404, 'NOT_FOUND', 'Not found');
    if (!roles.includes(member.role)) throw new AppError(403, 'FORBIDDEN', 'Not allowed');
    return member;
  }
}
