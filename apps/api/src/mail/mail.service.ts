import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { BRAND, type ApiEnv, DEFAULT_LOCALE, directionOf, isLocale } from '@dowr/shared';
import { createTransport, type Transporter } from 'nodemailer';
import { ENV } from '../config/config.tokens.js';
import { MAIL_TEXTS, type MailKind } from './mail.texts.js';

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly logger = new Logger('Mail');
  private readonly transport: Transporter;

  constructor(@Inject(ENV) private readonly env: ApiEnv) {
    this.transport = createTransport(env.SMTP_URL);
  }

  onModuleDestroy() {
    this.transport.close();
  }

  /**
   * Sends in the background. Callers don't wait, so response times never reveal
   * whether an email address has an account.
   */
  send(kind: MailKind, to: { email: string; locale: string }, link: string, business = '') {
    const locale = isLocale(to.locale) ? to.locale : DEFAULT_LOCALE;
    const text = MAIL_TEXTS[locale][kind];
    const body = text.body.replace('{business}', business);
    const url = escapeHtml(link);
    this.transport
      .sendMail({
        from: this.env.MAIL_FROM,
        to: to.email,
        subject: text.subject.replace('{business}', business),
        text: `${body}\n\n${link}\n\n${text.footer}`,
        html: `<div dir="${directionOf(locale)}" lang="${locale}" style="font:16px/1.6 sans-serif;color:${BRAND.foreground};max-width:480px">
<p>${escapeHtml(body)}</p>
<p><a href="${url}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:${BRAND.primary};color:#fff;text-decoration:none">${escapeHtml(text.action)}</a></p>
<p style="color:${BRAND.muted};font-size:14px">${escapeHtml(text.footer)}</p></div>`,
      })
      .catch(({ code, responseCode }: { code?: string; responseCode?: number }) => {
        // Never the message: mail servers repeat the address in it
        const why = [code, responseCode].filter(Boolean).join(' ') || 'unknown reason';
        this.logger.error(`${kind} email failed: ${why}`);
      });
  }
}
