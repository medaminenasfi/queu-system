import { buffer } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { Inject, Injectable } from '@nestjs/common';
import { BRAND, type Locale, LOCALES, type Urls } from '@dowr/shared';
import { Document, Font, Image, Page, renderToBuffer, Text, View } from '@react-pdf/renderer';
import QRCode from 'qrcode';
import { createElement as h } from 'react';
import sharp from 'sharp';
import { AppError } from '../common/app-error.js';
import { URLS } from '../config/config.tokens.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toPublicBusiness } from './entry-points.service.js';
import { StorageService } from '../uploads/storage.service.js';

const TEXTS: Record<Locale, { title: string; text: string }> = {
  fr: {
    title: 'Scannez, prenez votre numéro',
    text: "Suivez votre tour sur votre téléphone. Pas d'application à installer.",
  },
  ar: { title: 'امسح الرمز وخذ رقمك', text: 'تابع دورك على هاتفك، دون تثبيت أي تطبيق' },
  en: {
    title: 'Scan and take your number',
    text: 'Follow your turn on your phone. No app needed.',
  },
};
const FAMILY = ['Latin', 'Arabic'];

const font = (script: string) =>
  fileURLToPath(new URL(`../../assets/fonts/readex-pro-${script}-700.ttf`, import.meta.url));
Font.register({ family: 'Latin', src: font('latin') });
Font.register({ family: 'Arabic', src: font('arabic') });
Font.registerHyphenationCallback((word) => [word]);

/** An A4 poster in the languages the business offers. */
@Injectable()
export class PosterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  async create(businessId: string, id: string) {
    const entryPoint = await this.prisma.entryPoint.findUnique({
      where: { id, businessId },
      include: { business: true },
    });
    if (!entryPoint) throw new AppError(404, 'NOT_FOUND', 'Entry point not found');
    const { business, code } = entryPoint;
    const url = this.urls.entryPoint(code);
    const languages = LOCALES.filter((locale) => business.languages.includes(locale));
    const [qr, logo] = await Promise.all([
      // Level Q still scans with a scratch or a stain
      QRCode.toDataURL(url, { errorCorrectionLevel: 'Q', margin: 0, width: 1200 }),
      this.logo(business.logoUrl),
    ]);
    const pdf = await renderToBuffer(
      h(
        Document,
        { title: business.name, author: 'Dowr' },
        h(
          Page,
          {
            size: 'A4',
            style: {
              padding: 48,
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: FAMILY,
              color: BRAND.foreground,
              textAlign: 'center',
            },
          },
          h(
            View,
            { style: { alignItems: 'center' } },
            logo && h(Image, { src: logo, style: { maxHeight: 70, maxWidth: 200 } }),
            h(Text, { style: { fontSize: 30, marginTop: 10 } }, business.name),
          ),
          h(
            View,
            { style: { padding: 22, border: `6pt solid ${BRAND.primary}`, borderRadius: 24 } },
            h(Image, { src: qr, style: { width: 270, height: 270 } }),
          ),
          h(
            View,
            { style: { width: '100%' } },
            ...languages.map((locale) =>
              h(
                View,
                {
                  key: locale,
                  style: {
                    marginBottom: 14,
                    // Arabic paragraphs run from right to left
                    direction: locale === 'ar' ? 'rtl' : 'ltr',
                  },
                },
                h(Text, { style: { fontSize: 25, color: BRAND.primary } }, TEXTS[locale].title),
                h(Text, { style: { fontSize: 13, marginTop: 3 } }, TEXTS[locale].text),
              ),
            ),
          ),
          h(
            Text,
            { style: { fontSize: 10, color: BRAND.muted } },
            [url.replace(/^https?:\/\//, ''), toPublicBusiness(business).branding && 'Dowr']
              .filter(Boolean)
              .join('   ·   '),
          ),
        ),
      ),
    );
    return { code, pdf };
  }

  /** Stored as WebP, which PDF files can't contain. */
  private async logo(logoUrl: string | null) {
    if (!logoUrl) return null;
    try {
      const file = await this.storage.get(logoUrl.replace('/api/v1/public/', ''));
      if (!file) return null;
      const png = await sharp(await buffer(file))
        .png()
        .toBuffer();
      return `data:image/png;base64,${png.toString('base64')}`;
    } catch {
      return null; // a poster without the logo is better than none
    }
  }
}
