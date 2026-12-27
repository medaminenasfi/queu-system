import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { type ApiEnv, type Locale, localeSchema, type Urls } from '@dowr/shared';
import type { CookieOptions, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { AppError } from '../common/app-error.js';
import { randomToken } from '../common/tokens.js';
import { ENV, URLS } from '../config/config.tokens.js';

/** https://developers.google.com/identity/openid-connect/openid-connect */
export const GOOGLE_ENDPOINTS = Symbol('GOOGLE_ENDPOINTS');
export const googleEndpoints = {
  authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token',
  keys: 'https://www.googleapis.com/oauth2/v3/certs',
};
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export const GOOGLE_COOKIE = 'dowr_google';
const FLOW_MS = 10 * 60_000;
const flowSchema = z.object({
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  locale: localeSchema,
});

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  locale: Locale;
}

@Injectable()
export class GoogleService {
  private readonly keys: ReturnType<typeof createRemoteJWKSet>;
  private readonly cookie: CookieOptions;

  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    @Inject(URLS) private readonly urls: Urls,
    @Inject(GOOGLE_ENDPOINTS) private readonly endpoints: typeof googleEndpoints,
  ) {
    this.keys = createRemoteJWKSet(new URL(endpoints.keys));
    this.cookie = {
      httpOnly: true,
      // Lax: the browser comes back from Google's site
      sameSite: 'lax',
      secure: env.APP_URL.startsWith('https:'),
      path: '/',
    };
  }

  /** Remembers this attempt in the browser, and returns Google's address. */
  start(locale: Locale, response: Response): string {
    const { id } = this.client();
    const flow = { state: randomToken(), nonce: randomToken(), verifier: randomToken(), locale };
    response.cookie(GOOGLE_COOKIE, JSON.stringify(flow), { ...this.cookie, maxAge: FLOW_MS });
    const url = new URL(this.endpoints.authorize);
    url.search = new URLSearchParams({
      client_id: id,
      redirect_uri: this.redirectUri(),
      response_type: 'code',
      scope: 'openid email profile',
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    return url.href;
  }

  /** The attempt this browser started. Each one can be used once. */
  takeFlow(cookie: string | undefined, response: Response) {
    response.clearCookie(GOOGLE_COOKIE, this.cookie);
    try {
      return flowSchema.parse(JSON.parse(cookie ?? ''));
    } catch {
      return null;
    }
  }

  async profile(
    query: { code?: string; state?: string },
    flow: z.infer<typeof flowSchema>,
  ): Promise<GoogleProfile> {
    const { id, secret } = this.client();
    if (!query.code || query.state !== flow.state) throw refused('state');
    const response = await fetch(this.endpoints.token, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: query.code,
        client_id: id,
        client_secret: secret,
        redirect_uri: this.redirectUri(),
        code_verifier: flow.verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw refused(`token ${response.status}`);
    const { id_token: token } = (await response.json()) as { id_token: string };
    const options = { issuer: ISSUERS, audience: id, requiredClaims: ['exp', 'sub'] };
    const { payload } = await jwtVerify(token, this.keys, options);
    if (payload.nonce !== flow.nonce) throw refused('nonce');
    // Without this, anyone could claim someone else's address
    if (payload.email_verified !== true) throw refused('email');
    const email = z.email().parse(payload.email).toLowerCase();
    const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 80) : '';
    const fallback = email.split('@')[0]!;
    return { googleId: payload.sub!, email, name: name || fallback, locale: flow.locale };
  }

  private client() {
    const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = this.env;
    if (!id || !secret) throw new AppError(404, 'NOT_FOUND', 'Google login is off');
    return { id, secret };
  }

  /** Must be registered, letter for letter, in the Google Cloud console. */
  private redirectUri() {
    return this.urls.appApi('auth/google/callback');
  }
}

const refused = (why: string) => new AppError(400, 'GOOGLE_FAILED', `Google login failed: ${why}`);
