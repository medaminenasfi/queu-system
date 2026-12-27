import type { ApiEnv } from '@dowr/shared';
import { createTransport } from 'nodemailer';

/** Development: read phone messages in Mailpit, addressed to <number>@<channel>.localhost. */
export async function toLocalInbox(
  env: ApiEnv,
  channel: 'sms' | 'whatsapp',
  phone: string,
  text: string,
) {
  const transport = createTransport(env.SMTP_URL);
  const to = `${phone.replace(/\D/g, '')}@${channel}.localhost`;
  await transport.sendMail({ from: env.MAIL_FROM, to, subject: channel, text });
  transport.close();
}
