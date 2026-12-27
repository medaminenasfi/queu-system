import { Inject, Injectable } from '@nestjs/common';
import {
  type changePasswordSchema,
  isLocale,
  DEFAULT_LOCALE,
  type loginSchema,
  type Me,
  type registerSchema,
  type resetPasswordSchema,
  type updateProfileSchema,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { AppError } from '../common/app-error.js';
import { hashToken, randomToken } from '../common/tokens.js';
import { URLS } from '../config/config.tokens.js';
import { Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { GoogleProfile } from './google.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { inSeconds, SessionService } from './session.service.js';

const RESET_SECONDS = 3600;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  async register({ password, ...input }: z.infer<typeof registerSchema>) {
    const passwordHash = await hashPassword(password);
    try {
      return await this.prisma.user.create({ data: { ...input, passwordHash } });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, 'EMAIL_TAKEN', 'This email already has an account');
      }
      throw error;
    }
  }

  async login({ email, password }: z.infer<typeof loginSchema>) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!(await verifyPassword(user?.passwordHash, password)) || !user) {
      throw new AppError(401, 'BAD_CREDENTIALS', 'Wrong email or password');
    }
    return user;
  }

  /**
   * Google has checked the address. Nobody checks it at sign-up, so someone may have opened an
   * account with another person's email: the first proof closes every other way in.
   */
  async loginWithGoogle({ googleId, email, name, locale }: GoogleProfile) {
    const known = await this.prisma.user.findUnique({ where: { googleId } });
    if (known) return known;
    return this.prisma.$transaction(async (db) => {
      const emailVerifiedAt = new Date();
      const user = await db.user.findUnique({ where: { email } });
      if (!user)
        return db.user.create({ data: { email, name, locale, googleId, emailVerifiedAt } });
      if (user.googleId) throw new Error('this email belongs to another Google account');
      await this.audit.log({ action: 'user.google-linked', userId: user.id }, db);
      if (user.emailVerifiedAt) {
        return db.user.update({ where: { id: user.id }, data: { googleId } });
      }
      await this.sessions.revokeAll(user.id, db);
      return db.user.update({
        where: { id: user.id },
        data: { googleId, emailVerifiedAt, passwordHash: null, phone: null },
      });
    });
  }

  findByPhone(phone: string) {
    return this.prisma.user.findUnique({ where: { phone } });
  }

  /** The number must have been confirmed by a code. */
  async setPhone(userId: string, phone: string | null) {
    try {
      await this.prisma.user.update({ where: { id: userId }, data: { phone } });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new AppError(409, 'PHONE_TAKEN', 'Another account uses this number');
    }
    await this.audit.log({ action: phone ? 'user.phone-set' : 'user.phone-removed', userId });
  }

  /** Says nothing about whether the account exists. */
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    const token = await this.createPasswordLink(user.id, RESET_SECONDS);
    this.mail.send('reset', { email, locale: user.locale }, this.passwordUrl(user.locale, token));
  }

  async createPasswordLink(
    userId: string,
    seconds: number,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const token = randomToken();
    await db.passwordReset.create({
      data: { userId, tokenHash: hashToken(token), expiresAt: inSeconds(seconds) },
    });
    return token;
  }

  /** The token is after `#`, so it never reaches server logs. */
  passwordUrl(locale: string, token: string) {
    const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
    return `${this.urls.app(language, 'reset-password')}#${token}`;
  }

  async resetPassword({ token, password }: z.infer<typeof resetPasswordSchema>) {
    const passwordHash = await hashPassword(password);
    return this.prisma.$transaction(async (db) => {
      const now = new Date();
      const [used] = await db.passwordReset.updateManyAndReturn({
        where: { tokenHash: hashToken(token), usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (!used) throw new AppError(400, 'LINK_EXPIRED', 'This link is invalid or expired');
      const { userId } = used;
      // Older links and every open session stop working
      await db.passwordReset.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
      await this.sessions.revokeAll(userId, db);
      const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.emailVerifiedAt) {
        return db.user.update({ where: { id: userId }, data: { passwordHash } });
      }
      // The link proves who owns the address. See loginWithGoogle
      return db.user.update({
        where: { id: userId },
        data: { passwordHash, phone: null, emailVerifiedAt: now },
      });
    });
  }

  async changePassword(userId: string, input: z.infer<typeof changePasswordSchema>) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new AppError(400, 'WRONG_PASSWORD', 'The current password is wrong');
    }
    const passwordHash = await hashPassword(input.password);
    await this.prisma.$transaction(async (db) => {
      await db.user.update({ where: { id: userId }, data: { passwordHash } });
      await this.sessions.revokeAll(userId, db);
    });
  }

  async updateProfile(userId: string, data: z.infer<typeof updateProfileSchema>) {
    await this.prisma.user.update({ where: { id: userId }, data });
  }

  async me(userId: string): Promise<Me> {
    const { locale, passwordHash, ...user } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        passwordHash: true,
        locale: true,
        isSuperAdmin: true,
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            business: { select: { id: true, name: true, slug: true, logoUrl: true } },
          },
        },
      },
    });
    return {
      ...user,
      hasPassword: passwordHash !== null,
      locale: isLocale(locale) ? locale : DEFAULT_LOCALE,
    };
  }
}

export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
