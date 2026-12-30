'use client';

import {
  type BusinessDetails,
  hasRoom,
  inviteMemberSchema,
  type MemberSummary,
} from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Alert, Loading } from '@/components/ui/feedback';
import { Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { Row, Rows } from '@/components/ui/rows';
import { PageHeader, Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';

export function Team() {
  const t = useTranslations('team');
  const nav = useTranslations('nav');
  const errorText = useErrorText();
  const { current } = useSession();
  const path = `/businesses/${current?.business.id}/members`;
  const { data, error, reload } = useApi<MemberSummary[]>(path);
  const { data: business } = useApi<BusinessDetails>(`/businesses/${current?.business.id}`);
  const full = data && business && !hasRoom(business.plan, 'members', data.length);

  return (
    <>
      <PageHeader title={t('title')} back={{ href: '/settings', label: nav('settings') }} />
      <div className="space-y-10">
        <Section title={t('members')} split flush>
          {error && <Alert kind="error">{errorText(error)}</Alert>}
          {!data && !error && (
            <div className="p-5">
              <Loading shape="rows" />
            </div>
          )}
          <Rows>
            {data?.map((member) => (
              <MemberRow key={member.id} member={member} path={path} onChange={reload} />
            ))}
          </Rows>
        </Section>
        {full ? (
          <Section title={t('invite')} split>
            <UpgradeNote>{t('upgrade')}</UpgradeNote>
          </Section>
        ) : (
          <InviteForm key={path} path={path} onInvited={reload} />
        )}
      </div>
    </>
  );
}

function MemberRow(props: { member: MemberSummary; path: string; onChange: () => void }) {
  const { member, path, onChange } = props;
  const t = useTranslations('team');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function run(method: 'PATCH' | 'DELETE', body?: { role: string }) {
    setBusy(true);
    setError(null);
    try {
      await api(`${path}/${member.id}`, { method, body });
      onChange();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <Row className="space-y-3 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
            {member.name}
            {member.pending && (
              <span className="bg-warning-soft text-warning-foreground text-caption rounded-md px-2 py-0.5">
                {t('pending')}
              </span>
            )}
          </p>
          <p className="text-muted truncate text-sm">
            <bdi>{member.email}</bdi>
          </p>
        </div>
        {member.role === 'OWNER' ? (
          <p className="text-muted">{t('OWNER')}</p>
        ) : (
          <div className="flex gap-2">
            <select
              aria-label={`${t('role')}: ${member.name}`}
              value={member.role}
              disabled={busy}
              onChange={(event) => run('PATCH', { role: event.target.value })}
              className="control sm:w-40"
            >
              <option value="MANAGER">{t('MANAGER')}</option>
              <option value="STAFF">{t('STAFF')}</option>
            </select>
            <Button variant="danger" onClick={() => setConfirming(true)} disabled={busy}>
              {t('remove')}
            </Button>
          </div>
        )}
      </div>
      {confirming && (
        <div className="bg-danger-soft animate-rise flex flex-col gap-3 rounded-lg p-4 sm:flex-row sm:items-center sm:justify-between">
          <p>{t('confirmRemove', { name: member.name })}</p>
          <div className="flex gap-2">
            <Button variant="destructive" onClick={() => run('DELETE')} loading={busy}>
              {t('remove')}
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {common('cancel')}
            </Button>
          </div>
        </div>
      )}
      {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
    </Row>
  );
}

function InviteForm({ path, onInvited }: { path: string; onInvited: () => void }) {
  const t = useTranslations('team');
  const { form, submit, saved } = useAppForm(
    inviteMemberSchema,
    { name: '', email: '', role: 'STAFF' },
    async (body) => {
      await api(path, { method: 'POST', body });
      form.reset();
      onInvited();
    },
  );

  return (
    <Section title={t('invite')} split>
      <form
        method="post"
        onSubmit={submit}
        noValidate
        className="grid gap-x-6 gap-y-5 md:grid-cols-2"
      >
        <Field form={form} name="name" label={t('name')} autoComplete="off" />
        <Field
          form={form}
          name="email"
          label={t('email')}
          type="email"
          autoComplete="off"
          dir="ltr"
        />
        <div className="col-span-full space-y-5">
          <Field form={form} name="role" label={t('role')} hint={t('roleHint')}>
            <option value="STAFF">{t('STAFF')}</option>
            <option value="MANAGER">{t('MANAGER')}</option>
          </Field>
          <FormFooter form={form} saved={saved} savedText={t('invited')}>
            {t('sendInvite')}
          </FormFooter>
        </div>
      </form>
    </Section>
  );
}
