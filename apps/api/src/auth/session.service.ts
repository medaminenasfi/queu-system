import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import type { CookieOptions, Response } from 'express';
import { jwtVerify, SignJWT } from 'jose';
import { AppError } from '../common/app-error.js';
import { hashToken, randomToken } from '../common/tokens.js';
import { ENV } from '../config/config.tokens.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';

export const ACCESS_COOKIE = 'dowr_access';
export const REFRESH_COOKIE = 'dowr_refresh';
const ACCESS_SECONDS = 15 * 60;
const REFRESH_SECONDS = 30 * 24 * 3600;
/** Two tabs may refresh at the same moment; a later reuse means the token was stolen. */
const REUSE_GRACE_MS = 30_000;

type Audience = 'access' | 'realtime';

export interface AuthUser {
  id: string;
  sessionId: string;
  isSuperAdmin: boolean;
}

@Injectable()
export class SessionService {
  private readonly secret: Uint8Array;
  private readonly cookie: CookieOptions;

  constructor(
    @Inject(ENV) env: ApiEnv,
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {
    this.secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
    this.cookie = {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.APP_URL.startsWith('https:'),
      path: '/',
    };
  }

  async start(userId: string, response: Response) {
    const refresh = randomToken();
    const session = await this.prisma.session.create({
      data: { userId, tokenHash: hashToken(refresh), expiresAt: inSeconds(REFRESH_SECONDS) },
    });
    const access = await this.sign(session.id, 'access', ACCESS_SECONDS);
    response.cookie(ACCESS_COOKIE, access, { ...this.cookie, maxAge: ACCESS_SECONDS * 1000 });
    response.cookie(REFRESH_COOKIE, refresh, { ...this.cookie, maxAge: REFRESH_SECONDS * 1000 });
  }

  /** The WebSocket is on another host, where cookies don't go: it gets a short token instead. */
  realtimeToken(sessionId: string) {
    return this.sign(sessionId, 'realtime', 60);
  }

  private sign(sessionId: string, audience: Audience, seconds: number) {
    return new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience(audience)
      .setExpirationTime(`${seconds}s`)
      .sign(this.secret);
  }

  /** Checks the session in the database too, so logging out works immediately. */
  async authenticate(
    token: string | undefined,
    audience: Audience = 'access',
  ): Promise<AuthUser | null> {
    if (!token) return null;
    let sessionId: unknown;
    try {
      const options = { audience, algorithms: ['HS256'] };
      sessionId = (await jwtVerify(token, this.secret, options)).payload.sid;
    } catch {
      return null;
    }
    if (typeof sessionId !== 'string') return null;
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId, revokedAt: null },
      include: { user: { select: { id: true, isSuperAdmin: true } } },
    });
    return session && { sessionId, ...session.user };
  }

  /** Each refresh token works once. */
  async rotate(refresh: string | undefined, response: Response) {
    const session =
      refresh &&
      (await this.prisma.session.findUnique({ where: { tokenHash: hashToken(refresh) } }));
    if (!session || session.expiresAt < new Date()) throw this.expired(response);

    const claimed = await this.prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 1) return this.start(session.userId, response);

    const { revokedAt } = await this.prisma.session.findUniqueOrThrow({
      where: { id: session.id },
    });
    if (revokedAt && Date.now() - revokedAt.getTime() < REUSE_GRACE_MS) {
      throw new AppError(409, 'ALREADY_REFRESHED', 'Another tab refreshed this session');
    }
    await this.revokeAll(session.userId);
    throw this.expired(response);
  }

  async stop(sessionId: string | undefined, refresh: string | undefined, response: Response) {
    const or: Prisma.SessionWhereInput[] = [];
    if (sessionId) or.push({ id: sessionId });
    if (refresh) or.push({ tokenHash: hashToken(refresh) });
    if (or.length > 0) {
      await this.prisma.session.updateMany({
        where: { OR: or, revokedAt: null },
        // Backdated: a logged-out token gets no grace period
        data: { revokedAt: new Date(Date.now() - REUSE_GRACE_MS) },
      });
    }
    if (sessionId) this.realtime.disconnectSession(sessionId);
    this.clear(response);
  }

  async revokeAll(userId: string, db: Prisma.TransactionClient = this.prisma) {
    await db.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(Date.now() - REUSE_GRACE_MS) },
    });
    this.realtime.disconnectUser(userId);
  }

  private clear(response: Response) {
    response.clearCookie(ACCESS_COOKIE, this.cookie);
    response.clearCookie(REFRESH_COOKIE, this.cookie);
  }

  private expired(response: Response) {
    this.clear(response);
    return new AppError(401, 'UNAUTHENTICATED', 'Session expired');
  }
}

export const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000);
