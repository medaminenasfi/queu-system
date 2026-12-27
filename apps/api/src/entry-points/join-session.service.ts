import { Inject, Injectable } from '@nestjs/common';
import { type ApiEnv, JOIN_SECONDS } from '@dowr/shared';
import { jwtVerify, SignJWT } from 'jose';
import { ENV } from '../config/config.tokens.js';

export interface JoinSession {
  businessId: string;
  source: 'QR' | 'NFC';
}

/** Proof that a code of this business was scanned less than 15 minutes ago. */
@Injectable()
export class JoinSessionService {
  private readonly secret: Uint8Array;

  constructor(@Inject(ENV) env: ApiEnv) {
    this.secret = new TextEncoder().encode(env.JOIN_SESSION_SECRET);
  }

  create({ businessId, source }: JoinSession, now = new Date()) {
    return new SignJWT({ source })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(businessId)
      .setAudience('join')
      .setExpirationTime(Math.floor(now.getTime() / 1000) + JOIN_SECONDS)
      .sign(this.secret);
  }

  async read(token: string | undefined): Promise<JoinSession | null> {
    if (!token) return null;
    try {
      const options = { audience: 'join', algorithms: ['HS256'] };
      const { payload } = await jwtVerify(token, this.secret, options);
      return { businessId: payload.sub!, source: payload.source as JoinSession['source'] };
    } catch {
      return null;
    }
  }
}
