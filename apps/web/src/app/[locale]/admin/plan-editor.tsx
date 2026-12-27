'use client';

import { type AdminBusiness, changePlanSchema, type PlanChangeSummary, PLANS } from '@dowr/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { z } from 'zod';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';

const emptyToNull = (value: string) => value.trim() || null;
/** What people type, turned into what the API expects. */
const schema = z.object({
  plan: changePlanSchema.shape.plan,
  validUntil: z
    .string()
    .transform((day) => (day ? new Date(`${day}T23:59:59`).toISOString() : null)),
  amountTnd: z.string().transform(emptyToNull).pipe(changePlanSchema.shape.amountTnd),
  note: z.string().transform(emptyToNull).pipe(changePlanSchema.shape.note),
});

export function PlanEditor(props: { business: AdminBusiness; onChange: () => void }) {
  const t = useTranslations('admin');
  const plan = useTranslations('plan');
  const format = useFormatter();
  const path = `/admin/businesses/${props.business.id}`;
  const { data: history, reload } = useApi<PlanChangeSummary[]>(`${path}/plan-changes`);
  const defaults = { plan: 'PRO' as const, validUntil: '', amountTnd: '', note: '' };
  const { form, submit, saved } = useAppForm(schema, defaults, async (body) => {
    await api(`${path}/plan`, { method: 'POST', body });
    form.reset();
    reload();
    props.onChange();
  });
  const day = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium' });

  return (
    <div className="border-border mt-4 grid gap-8 border-t pt-4 sm:grid-cols-2">
      <form method="post" onSubmit={submit} noValidate className="space-y-4">
        <Field form={form} name="plan" label={t('plan')}>
          {PLANS.map((item) => (
            <option key={item} value={item}>
              {plan(item)}
            </option>
          ))}
        </Field>
        <Field
          form={form}
          name="validUntil"
          label={t('validUntil')}
          hint={t('validUntilHint')}
          type="date"
        />
        <Field form={form} name="amountTnd" label={t('amount')} inputMode="decimal" dir="ltr" />
        <Field form={form} name="note" label={t('note')} />
        <FormFooter form={form} saved={saved} savedText={t('applied')}>
          {t('apply')}
        </FormFooter>
      </form>
      <div>
        <h2 className="mb-2 font-semibold">{t('history')}</h2>
        {history?.length === 0 && <p className="text-muted">{t('noHistory')}</p>}
        <ul className="divide-border divide-y text-sm">
          {history?.map((item) => (
            <li key={item.id} className="py-2">
              {day(item.createdAt)} · {plan(item.plan)}
              {item.validUntil && ` · ${plan('until', { date: day(item.validUntil) })}`}
              {item.amountTnd && ` · ${item.amountTnd} TND`}
              {item.note && <span className="text-muted block">{item.note}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
