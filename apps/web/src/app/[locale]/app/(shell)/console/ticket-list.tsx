'use client';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { localize, noteSchema, type QueueSetup, type StaffTicket } from '@dowr/shared';
import { GripVertical } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { cn } from '@/lib/cn';
import type { Run } from './counter-card';
import { TransferForm } from './transfer-form';

interface Props {
  title: string;
  empty?: string;
  tickets: StaffTicket[];
  setup: QueueSetup;
  canWriteNotes: boolean;
  busy: boolean;
  run: Run;
  canTransfer?: boolean;
  /** People can be dragged to another place. */
  canReorder?: boolean;
  /** Shows "Call again", for people who missed their turn. */
  recallTo?: string;
}

/** The library only speaks English: the list itself is read out instead. */
const nothing = () => undefined;
const SILENT = {
  onDragStart: nothing,
  onDragOver: nothing,
  onDragEnd: nothing,
  onDragCancel: nothing,
};

export function TicketList({ title, empty, tickets: line, ...props }: Props) {
  const t = useTranslations('console');
  const { canReorder = false, run } = props;
  // Shows the new order at once, until the server answers with the true one
  const [moved, setMoved] = useState<{ from: StaffTicket[]; ids: string[] } | null>(null);
  const tickets =
    moved?.from === line
      ? moved.ids.flatMap((id) => line.find((ticket) => ticket.id === id) ?? [])
      : line;
  const ids = tickets.map(({ id }) => id);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const drop = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    const afterId = next[next.indexOf(String(active.id)) - 1] ?? null;
    setMoved({ from: line, ids: next });
    // Refused: back to the true order
    void run(`/tickets/${active.id}/move`, { afterId }).then(() => setMoved(null));
  };

  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {tickets.length === 0 && <p className="text-muted">{empty}</p>}
      <DndContext
        id={props.recallTo ? 'missed' : 'waiting'}
        accessibility={{
          screenReaderInstructions: { draggable: t('dragHelp') },
          announcements: SILENT,
        }}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={drop}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy} disabled={!canReorder}>
          <ul className="border-border bg-surface divide-border divide-y overflow-hidden rounded-xl border empty:hidden">
            {tickets.map((ticket) => (
              <TicketRow
                key={ticket.id}
                ticket={ticket}
                dragLabel={t('drag', { code: ticket.code })}
                {...props}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </section>
  );
}

function TicketRow({
  ticket,
  setup,
  canTransfer,
  canWriteNotes,
  busy,
  run,
  recallTo,
  canReorder,
  dragLabel,
}: { ticket: StaffTicket; dragLabel: string } & Omit<Props, 'title' | 'empty' | 'tickets'>) {
  const t = useTranslations('console');
  const locale = useLocale();
  const format = useFormatter();
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const person = setup.counters.find(({ id }) => id === ticket.preferredCounterId);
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

  const {
    setNodeRef,
    setActivatorNodeRef,
    listeners,
    attributes,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: ticket.id });

  const hasDetails =
    ticket.phone ||
    ticket.answer ||
    ticket.note ||
    canWriteNotes ||
    canReorder ||
    canTransfer ||
    (ticket.needsCheckIn && !recallTo);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('bg-surface px-4 py-3', isDragging && 'relative z-10 shadow-lg')}
    >
      <div className="flex items-center gap-3">
        {canReorder && (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={dragLabel}
            className="text-muted -ms-3 flex size-11 shrink-0 cursor-grab touch-none items-center justify-center"
          >
            <GripVertical aria-hidden className="size-5" />
          </button>
        )}
        <span className="min-w-14 text-2xl font-bold tabular-nums">
          <bdi>{ticket.code}</bdi>
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {ticket.isPriority && (
              <span className="bg-accent me-2 rounded px-1.5 py-0.5 text-sm">{t('priority')}</span>
            )}
            {ticket.customerName ?? t('noName')}
          </p>
          {ticket.needsCheckIn && <p className="text-sm font-medium">{t('notHere')}</p>}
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
      {hasDetails && (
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
            {ticket.needsCheckIn && !recallTo && (
              <Button
                variant="outline"
                disabled={busy}
                className="w-full sm:me-3 sm:w-auto"
                onClick={() => run(`/tickets/${ticket.id}/check-in`)}
              >
                {t('isHere')}
              </Button>
            )}
            {canReorder && (
              <Button
                variant="outline"
                disabled={busy}
                className="w-full sm:w-auto"
                onClick={() =>
                  run(`/tickets/${ticket.id}/priority`, { isPriority: !ticket.isPriority })
                }
              >
                {t(ticket.isPriority ? 'removePriority' : 'givePriority')}
              </Button>
            )}
            {canTransfer && <TransferForm ticketId={ticket.id} setup={setup} run={run} />}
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
