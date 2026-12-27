'use client';

import { type CounterSettings, localize, noteSchema, type StaffTicket } from '@dowr/shared';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import type { Run } from './counter-card';

interface Props {
  title: string;
  empty?: string;
  tickets: StaffTicket[];
  counters: CounterSettings[];
  canWriteNotes: boolean;
  busy: boolean;
  run: Run;
  /** Shows "Call again", for people who missed their turn. */
  recallTo?: string;
}

export function TicketList({ title, empty, tickets, ...props }: Props) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {tickets.length === 0 && <p className="text-muted">{empty}</p>}
      <ul className="border-border bg-surface divide-border divide-y rounded-xl border empty:hidden">
        {tickets.map((ticket) => (
          <TicketRow key={ticket.id} ticket={ticket} {...props} />
        ))}
      </ul>
    </section>
  );
}

function TicketRow({
  ticket,
  counters,
  canWriteNotes,
  busy,
  run,
  recallTo,
}: { ticket: StaffTicket } & Omit<Props, 'title' | 'empty' | 'tickets'>) {
  const t = useTranslations('console');
  const locale = useLocale();
  const format = useFormatter();
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const person = counters.find(({ id }) => id === ticket.preferredCounterId);
  const details = [
    localize(ticket.service, locale),
    person && t('wants', { name: person.label }),
    format.dateTime(new Date(ticket.joinedAt), {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    }),
  ].filter(Boolean);

  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="min-w-14 text-2xl font-bold tabular-nums">
          <bdi>{ticket.code}</bdi>
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{ticket.customerName ?? t('noName')}</p>
          <p className="text-muted text-sm">
            {details.map((detail, index) => (
              <span key={index}>
                {index > 0 && ' · '}
                <bdi>{detail}</bdi>
              </span>
            ))}
          </p>
        </div>
        {recallTo && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => run(`/tickets/${ticket.id}/recall`, { counterId: recallTo })}
          >
            {t('recall')}
          </Button>
        )}
      </div>
      {(ticket.phone || ticket.answer || ticket.note || canWriteNotes) && (
        <details className="mt-1">
          <summary className="text-primary min-h-9 cursor-pointer py-1.5 text-sm">
            {ticket.note ?? t('details')}
          </summary>
          <div className="space-y-3 pb-2">
            {ticket.answer && <p>{ticket.answer}</p>}
            {ticket.phone && (
              <a href={`tel:${ticket.phone}`} className="text-primary block py-1 underline">
                <bdi dir="ltr">{ticket.phone}</bdi>
              </a>
            )}
            {canWriteNotes && <NoteForm ticket={ticket} run={run} />}
          </div>
        </details>
      )}
    </li>
  );
}

function NoteForm({ ticket, run }: { ticket: StaffTicket; run: Run }) {
  const t = useTranslations('console');
  const common = useTranslations('common');
  const { form, submit } = useAppForm(noteSchema, { note: ticket.note ?? '' }, (body) =>
    run(`/tickets/${ticket.id}/note`, body, 'PATCH'),
  );
  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-2">
      <Field form={form} name="note" label={t('note')} hint={t('noteHint')} />
      <FormFooter form={form}>{common('save')}</FormFooter>
    </form>
  );
}
