import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, Res } from '@nestjs/common';
import { DEFAULT_LOCALE, isLocale, startPaymentSchema, type Urls } from '@dowr/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { CurrentUser, Public, Roles } from '../auth/auth.guard.js';
import type { AuthUser } from '../auth/session.service.js';
import { AppError } from '../common/app-error.js';
import { zod } from '../common/zod.pipe.js';
import { URLS } from '../config/config.tokens.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { PaymentProviders, TestProvider } from './payment-provider.js';
import { PaymentsService } from './payments.service.js';

const webhookSchema = z.object({ payment_ref: z.string().min(1).max(200) });

@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly limits: RateLimitService,
  ) {}

  @Roles('OWNER')
  @Get('businesses/:businessId/billing')
  billing(@Param('businessId') businessId: string) {
    return this.payments.billing(businessId);
  }

  @Roles('OWNER')
  @Post('businesses/:businessId/payments')
  async start(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @Body(zod(startPaymentSchema)) body: z.infer<typeof startPaymentSchema>,
  ) {
    await this.limits.hit('payment', businessId, 20, 3600);
    return this.payments.start(user.id, businessId, body);
  }

  @Roles('OWNER')
  @HttpCode(200)
  @Post('businesses/:businessId/payments/check')
  async check(@Param('businessId') businessId: string) {
    await this.limits.hit('payment-check', businessId, 60, 5 * 60);
    return this.payments.check(businessId);
  }

  @Public()
  @RateLimit({ name: 'payment-webhook', limit: 300, windowSeconds: 60 })
  @Get('public/payments/webhook')
  async webhook(@Query(zod(webhookSchema)) query: z.infer<typeof webhookSchema>) {
    await this.payments.settle(query.payment_ref);
    return { received: true };
  }
}

/** The pretend payment page. Answers 404 unless PAYMENT_PROVIDER=test. */
@Controller('test-payments/:ref')
export class TestPaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly providers: PaymentProviders,
    private readonly prisma: PrismaService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  @Get()
  async page(@Param('ref') ref: string, @Res() response: Response) {
    const { millimes } = await this.provider().find(ref);
    response.set('content-security-policy', "default-src 'none'; form-action 'self'");
    // Otherwise the form is sent without an origin, and refused
    response.set('referrer-policy', 'same-origin');
    response.type('html').send(`<!doctype html><meta name="viewport" content="width=device-width">
<title>Test payment</title><h1>Test payment</h1><p>${(millimes / 1000).toFixed(3)} TND. No money moves.</p>
<form method="post"><button>Pay</button></form>`);
  }

  @Post()
  async pay(@CurrentUser() user: AuthUser, @Param('ref') ref: string, @Res() response: Response) {
    await this.provider().pay(ref);
    await this.payments.settle(ref);
    const { locale } = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
    response.redirect(303, this.urls.app(language, 'subscription'));
  }

  private provider() {
    const { current } = this.providers;
    if (!(current instanceof TestProvider)) throw new AppError(404, 'NOT_FOUND', 'Not found');
    return current;
  }
}
