'use client';

import {
  type BranchSummary,
  createBranchSchema,
  hasRoom,
  type OpeningHours,
  updateBranchSchema,
} from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { api } from '@/lib/api';
import { currentPosition } from '@/lib/position';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { HoursEditor } from '../business/hours-editor';

export function Branches() {
  const nav = useTranslations('nav');
  const t = useTranslations('branches');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const { data: business, error: businessError } = useBusiness();
  const path = `/businesses/${business?.id}/branches`;
  const { data: branches, error, reload } = useApi<BranchSummary[]>(business ? path : null);
  const [open, setOpen] = useState<string | null>(null);
  const done = () => {
    setOpen(null);
    reload();
  };

  const problem = businessError ?? error;
  if (problem) return <Alert kind="error">{errorText(problem)}</Alert>;
  if (!business || !branches) return <p className="text-muted">{common('loading')}</p>;
  return (
    <>
      <PageTitle>{nav('branches')}</PageTitle>
      <p className="text-muted -mt-3 mb-5">{t('text')}</p>
      <div className="space-y-6">
        {branches.map((branch) => (
          <Section key={branch.id} title={branch.name}>
            <p className="text-muted -mt-2 mb-3">
              {[branch.address, t('queues', { count: branch.queues })].filter(Boolean).join(' · ')}
            </p>
            {open === branch.id ? (
              <EditBranch
                branch={branch}
                canRemove={branches.length > 1 && branch.queues === 0}
                onChange={reload}
                onDone={done}
              />
            ) : (
              <Button variant="outline" onClick={() => setOpen(branch.id)}>
                {t('edit')}
              </Button>
            )}
          </Section>
        ))}
        {!hasRoom(business.plan, 'branches', branches.length) ? (
          <UpgradeNote>{t('upgrade')}</UpgradeNote>
        ) : open === 'new' ? (
          <Section title={t('add')}>
            <AddBranch path={path} onDone={done} />
          </Section>
        ) : (
          <Button variant="outline" onClick={() => setOpen('new')}>
            {t('add')}
          </Button>
        )}
      </div>
    </>
  );
}

function AddBranch({ path, onDone }: { path: string; onDone: () => void }) {
  const t = useTranslations('branches');
  const { form, submit } = useAppForm(
    createBranchSchema,
    { name: '', address: '' },
    async (body) => {
      await api(path, { method: 'POST', body });
      onDone();
    },
  );
  return (
    <form method="post" noValidate onSubmit={submit} className="max-w-md space-y-5">
      <Field form={form} name="name" label={t('name')} />
      <Field form={form} name="address" label={t('address')} hint={t('addressHint')} />
      <FormFooter form={form}>{t('add')}</FormFooter>
    </form>
  );
}

const detailsSchema = updateBranchSchema.pick({ name: true, address: true }).required();

function EditBranch({
  branch,
  canRemove,
  onChange,
  onDone,
}: {
  branch: BranchSummary;
  canRemove: boolean;
  onChange: () => void;
  onDone: () => void;
}) {
  const t = useTranslations('branches');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const path = `/branches/${branch.id}`;
  const [hours, setHours] = useState<OpeningHours | null>(branch.openingHours);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const { form, submit } = useAppForm(
    detailsSchema,
    { name: branch.name, address: branch.address ?? '' },
    async (body) => {
      await api(path, { method: 'PATCH', body: { ...body, openingHours: hours } });
      onDone();
    },
  );
  const run = async (action: () => Promise<unknown>, after: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      after();
    } catch (problem) {
      setError(problem);
    }
    setBusy(false);
  };
  const setLocation = (location: BranchSummary['location']) =>
    api(path, { method: 'PATCH', body: { location } });

  return (
    <div className="space-y-6">
      <form method="post" noValidate onSubmit={submit} className="space-y-5">
        <div className="max-w-md space-y-5">
          <Field form={form} name="name" label={t('name')} />
          <Field form={form} name="address" label={t('address')} hint={t('addressHint')} />
        </div>
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input
            type="checkbox"
            checked={hours === null}
            onChange={(event) => setHours(event.target.checked ? null : {})}
            className="accent-primary size-5"
          />
          {t('sameHours')}
        </label>
        {hours && <HoursEditor value={hours} onChange={setHours} />}
        <div className="flex flex-wrap gap-2">
          <FormFooter form={form}>{common('save')}</FormFooter>
          <Button variant="outline" onClick={onDone} className="w-full sm:w-auto">
            {common('cancel')}
          </Button>
          {canRemove && (
            <Button
              variant="danger"
              disabled={busy}
              className="w-full sm:w-auto"
              onClick={() => run(() => api(path, { method: 'DELETE' }), onDone)}
            >
              {t('remove')}
            </Button>
          )}
        </div>
      </form>
      <div className="border-border space-y-3 border-t pt-5">
        <h3 className="font-semibold">{t('location')}</h3>
        <p className="text-muted max-w-prose">{t('locationText')}</p>
        {branch.location && (
          <a
            href={`https://www.google.com/maps?q=${branch.location.latitude},${branch.location.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="text-primary inline-block py-2 underline"
          >
            {t('seeMap')}
          </a>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const { latitude, longitude } = await currentPosition();
                await setLocation({ latitude, longitude });
              }, onChange)
            }
          >
            {t('useMine')}
          </Button>
          {branch.location && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => run(() => setLocation(null), onChange)}
            >
              {t('forget')}
            </Button>
          )}
        </div>
        {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
      </div>
    </div>
  );
}
