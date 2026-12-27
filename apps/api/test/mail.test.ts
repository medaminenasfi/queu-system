import { createServer, type Server } from 'node:net';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { type ApiEnv, apiEnvSchema, parseEnv } from '@dowr/shared';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { MailService } from '../src/mail/mail.service.js';

/** A mail server that refuses the recipient and repeats the address, like most of them do. */
let server: Server;
beforeAll(async () => {
  server = createServer((socket) => {
    socket.on('error', () => {});
    socket.write('220 test\r\n');
    socket.on('data', (data) => {
      const refused = String(data).match(/^RCPT TO:<(.+)>/);
      socket.write(refused ? `550 5.1.1 <${refused[1]}> unknown user\r\n` : '250 ok\r\n');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});
afterAll(() => server.close());

it('reports an email that failed, without the address of the person', async () => {
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  const { port } = server.address() as AddressInfo;
  const env: ApiEnv = {
    ...parseEnv(apiEnvSchema, process.env),
    SMTP_URL: `smtp://127.0.0.1:${port}`,
  };
  const mail = new MailService(env);
  mail.send('reset', { email: 'amina@example.test', locale: 'fr' }, 'https://x.test/#secret');
  await expect.poll(() => log.mock.calls.length).toBe(1);
  mail.onModuleDestroy();
  const written = JSON.stringify(log.mock.calls);
  log.mockRestore();
  expect(written).toContain('reset email failed');
  expect(written).toContain('550');
  expect(written).not.toContain('amina');
  expect(written).not.toContain('secret');
});
