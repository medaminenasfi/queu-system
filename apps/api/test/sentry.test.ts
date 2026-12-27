import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import * as Sentry from '@sentry/node';
import { afterAll, expect, it } from 'vitest';
import { startSentry } from '../src/sentry.js';

const received: string[] = [];
const server = createServer((request, response) => {
  request.on('data', (chunk: Buffer) => received.push(chunk.toString()));
  request.on('end', () => response.end('{}'));
});
afterAll(() => server.close());

it('reports errors without personal data', async () => {
  // Built at runtime: Sentry attaches our own source code, which is fine
  const secret = randomUUID();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.SENTRY_DSN = `http://key@127.0.0.1:${(server.address() as AddressInfo).port}/1`;
  startSentry();
  Sentry.setUser({ email: `${secret}@example.test` });
  Sentry.getCurrentScope().addEventProcessor((event) => ({
    ...event,
    request: { url: `/ticket/${secret}`, cookies: { a: secret } },
  }));
  Sentry.captureException(new Error('visible message'));
  expect(await Sentry.flush(5000)).toBe(true);
  const sent = received.join('');
  expect(sent).toContain('visible message');
  expect(sent).not.toContain(secret);
});
