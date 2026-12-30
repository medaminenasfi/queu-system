'use client';

import { BRAND, type BusinessDetails, DEFAULT_COLOR, updateBusinessSchema } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { CheckField, Field, FormFooter, useAppForm } from '@/components/ui/form';
import { Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { api } from '@/lib/api';

const schema = updateBusinessSchema
  .pick({ themeColor: true, googleReviewUrl: true, hideBranding: true })
  .required();

export function LookForm({ business }: { business: BusinessDetails }) {
  const t = useTranslations('look');
  const common = useTranslations('common');
  const { themeColor, googleReviewUrl, hideBranding } = business;
  const { form, submit, saved } = useAppForm(
    schema,
    {
      // Never chosen: what customers see today is the colour of Dowr
      themeColor: themeColor === DEFAULT_COLOR ? BRAND.primary : themeColor,
      googleReviewUrl: googleReviewUrl ?? '',
      hideBranding,
    },
    (body) => api(`/businesses/${business.id}`, { method: 'PATCH', body }),
  );
  return (
    <Section title={t('title')} split>
      {business.plan === 'FREE' ? (
        <UpgradeNote>{t('upgrade')}</UpgradeNote>
      ) : (
        <form
          method="post"
          onSubmit={submit}
          noValidate
          className="grid gap-x-6 gap-y-5 md:grid-cols-2"
        >
          <Field
            form={form}
            name="themeColor"
            label={t('color')}
            hint={t('colorHint')}
            type="color"
          />
          <Field
            form={form}
            name="googleReviewUrl"
            label={t('review')}
            hint={t('reviewHint')}
            type="url"
            inputMode="url"
            dir="ltr"
            placeholder="https://g.page/r/…"
          />
          <div className="col-span-full space-y-4">
            <CheckField form={form} name="hideBranding" label={t('hideBranding')} />
            <FormFooter form={form} saved={saved} savedText={common('saved')}>
              {common('save')}
            </FormFooter>
          </div>
        </form>
      )}
    </Section>
  );
}
