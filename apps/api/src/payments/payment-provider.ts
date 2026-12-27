import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv, Urls } from '@dowr/shared';
import { randomToken } from '../common/tokens.js';
import { ENV, URLS } from '../config/config.tokens.js';

export interface NewPayment {
  /** Our own id, repeated by the provider in its answers. */
  orderId: string;
  millimes: number;
  description: string;
}
export interface ProviderPayment {
  isPaid: boolean;
  orderId: string;
  millimes: number;
  currency: string;
}
/** To change provider, write another one of these. */
export interface PaymentProvider {
  readonly name: string;
  start(payment: NewPayment): Promise<{ ref: string; url: string }>;
  /** Asks the provider. Its webhook is only a hint: anyone could call that address. */
  find(ref: string): Promise<ProviderPayment>;
}

/** The link stops working after this. */
export const LINK_MINUTES = 60;

/** https://docs.konnect.network/docs/en/api-integration/endpoints/initiate-payment */
class KonnectProvider implements PaymentProvider {
  readonly name = 'konnect';

  constructor(
    private readonly url: string,
    private readonly key: string,
    private readonly walletId: string,
    private readonly webhook: string,
  ) {}

  async start({ orderId, millimes, description }: NewPayment) {
    const answer = await this.call('payments/init-payment', {
      receiverWalletId: this.walletId,
      token: 'TND',
      amount: millimes,
      type: 'immediate',
      description,
      lifespan: LINK_MINUTES,
      orderId,
      webhook: this.webhook,
    });
    const { payUrl, paymentRef } = answer as { payUrl?: string; paymentRef?: string };
    if (!payUrl?.startsWith('https://') || !paymentRef) throw new Error('Konnect: no payment link');
    return { ref: paymentRef, url: payUrl };
  }

  async find(ref: string) {
    const answer = await this.call(`payments/${encodeURIComponent(ref)}`);
    const { payment } = answer as {
      payment: { status: string; amount: number; token: string; orderId: string };
    };
    return {
      isPaid: payment.status === 'completed',
      orderId: payment.orderId,
      millimes: payment.amount,
      currency: payment.token,
    };
  }

  private async call(path: string, body?: object): Promise<unknown> {
    const response = await fetch(`${this.url.replace(/\/+$/, '')}/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-api-key': this.key, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Konnect answered ${response.status}`);
    return response.json();
  }
}

/** Development: a page with a "Pay" button that costs nothing. */
export class TestProvider implements PaymentProvider {
  readonly name = 'test';
  private readonly payments = new Map<string, ProviderPayment>();

  constructor(private readonly urls: Urls) {}

  async start({ orderId, millimes }: NewPayment) {
    const ref = randomToken();
    this.payments.set(ref, { isPaid: false, orderId, millimes, currency: 'TND' });
    return { ref, url: this.urls.appApi(`test-payments/${ref}`) };
  }

  async find(ref: string) {
    const payment = this.payments.get(ref);
    if (!payment) throw new Error('Unknown test payment');
    return payment;
  }

  async pay(ref: string) {
    (await this.find(ref)).isPaid = true;
  }
}

/** The provider chosen in the settings, or none. */
@Injectable()
export class PaymentProviders {
  readonly current: PaymentProvider | null;

  constructor(@Inject(ENV) env: ApiEnv, @Inject(URLS) urls: Urls) {
    this.current = choose(env, urls);
  }
}

function choose(env: ApiEnv, urls: Urls): PaymentProvider | null {
  if (env.PAYMENT_PROVIDER === 'test') {
    if (env.NODE_ENV === 'production' || env.APP_URL.startsWith('https:')) {
      throw new Error('PAYMENT_PROVIDER=test would give Pro Ultimate for free on a real site');
    }
    return new TestProvider(urls);
  }
  if (env.PAYMENT_PROVIDER === 'konnect') {
    const { KONNECT_API_URL: url, KONNECT_API_KEY: key, KONNECT_WALLET_ID: wallet } = env;
    if (!key || !wallet) throw new Error('Konnect needs KONNECT_API_KEY and KONNECT_WALLET_ID');
    return new KonnectProvider(url, key, wallet, urls.api('public/payments/webhook'));
  }
  return null;
}
