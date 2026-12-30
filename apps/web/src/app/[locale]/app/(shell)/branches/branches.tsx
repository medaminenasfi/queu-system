'use client';

import {
  type BranchSummary,
  createBranchSchema,
  hasRoom,
  type OpeningHours,
  updateBranchSchema,
} from '@dowr/shared';
import { ExternalLink, LocateFixed, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Loading } from '@/components/ui/feedback';
import { CheckLine, Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { AddButton, Row, Rows, RowsFooter } from '@/components/ui/rows';
import { PageHeader, Panel } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { api } from '@/lib/api';
import { currentPosition } from '@/lib/position';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { HoursEditor } from '../business/hours-editor';

export function Branches() {
  const nav = useTranslations('nav');
  const t = useTranslations('branches');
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
  if (!business || !branches) return <Loading />;
  return (
    <>
      <PageHeader
        title={nav('branches')}
        description={t('text')}
        back={{ href: '/settings', label: nav('settings') }}
      />
      <Panel className="overflow-hidden p-0 sm:p-0">
        <Rows>
          {branches.map((branch) => (
            <Row key={branch.id} className="py-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="bg-primary-soft text-primary grid size-10 shrink-0 place-items-center rounded-lg">
                    <MapPin aria-hidden className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-sans text-base leading-normal font-semibold">
                      {branch.name}
                    </h2>
                    <p className="text-muted text-sm">
                      {[branch.address, t('queues', { count: branch.queues })]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                {open !== branch.id && (
                  <Button variant="outline" size="sm" onClick={() => setOpen(branch.id)}>
                    {t('edit')}
                  </Button>
                )}
              </div>
              {open === branch.id && (
                <div className="border-border-subtle mt-4 border-t pt-5">
                  <EditBranch
                    branch={branch}
                    canRemove={branches.length > 1 && branch.queues === 0}
                    onChange={reload}
                    onDone={done}
                  />
                </div>
              )}
            </Row>
          ))}
        </Rows>
        <RowsFooter>
          {!hasRoom(business.plan, 'branches', branches.length) ? (
            <UpgradeNote>{t('upgrade')}</UpgradeNote>
          ) : open === 'new' ? (
            <AddBranch path={path} onDone={done} />
          ) : (
            <AddButton onClick={() => setOpen('new')}>{t('add')}</AddButton>
          )}
        </RowsFooter>
      </Panel>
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
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="grid gap-x-6 gap-y-5 py-2 md:grid-cols-2"
    >
      <Field form={form} name="name" label={t('name')} />
      <Field form={form} name="address" label={t('address')} hint={t('addressHint')} />
      <div className="col-span-full space-y-4">
        <FormFooter form={form}>{t('add')}</FormFooter>
      </div>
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
        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
          <Field form={form} name="name" label={t('name')} />
          <Field form={form} name="address" label={t('address')} hint={t('addressHint')} />
        </div>
        <CheckLine
          checked={hours === null}
          onChange={(event) => setHours(event.target.checked ? null : {})}
          className="font-semibold"
        >
          {t('sameHours')}
        </CheckLine>
        {hours && <HoursEditor value={hours} onChange={setHours} />}
        <div className="flex flex-wrap gap-2">
          <FormFooter form={form}>{common('save')}</FormFooter>
          <Button variant="ghost" onClick={onDone} className="w-full sm:w-auto">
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
      <div className="border-border-subtle space-y-3 border-t pt-5">
        <h3 className="font-semibold">{t('location')}</h3>
        <p className="text-muted max-w-prose">{t('locationText')}</p>
        {branch.location && (
          <a
            href={`https://www.google.com/maps?q=${branch.location.latitude},${branch.location.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="link inline-flex items-center gap-2 py-2"
          >
            {t('seeMap')}
            <ExternalLink aria-hidden className="size-4" />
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
            <LocateFixed aria-hidden className="size-5" />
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
