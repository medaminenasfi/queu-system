import { randomInt, randomUUID } from 'node:crypto';
import { type Browser, expect, type Page } from '@playwright/test';

export const APP = process.env.APP_URL!;
export const PASSWORD = 'correct horse battery';
export const newEmail = () => `${randomUUID()}@example.test`;

/** A separate person: own cookies, own address (so tests don't share rate limits). */
export async function visitor(browser: Browser): Promise<Page> {
  const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': ip } });
  return context.newPage();
}

export async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, page.url()).toBe(0);
}

/** Reads the newest email sent to this address and returns its link. */
export async function linkFromEmail(email: string): Promise<string> {
  const inbox = process.env.MAIL_INBOX_URL!;
  let id = '';
  await expect
    .poll(async () => {
      const response = await fetch(
        `${inbox}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const { messages } = (await response.json()) as { messages: { ID: string }[] };
      return (id = messages[0]?.ID ?? '');
    })
    .not.toBe('');
  const message = (await (await fetch(`${inbox}/api/v1/message/${id}`)).json()) as { Text: string };
  return message.Text.match(/https?:\/\/\S+/)![0];
}
