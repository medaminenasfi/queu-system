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
import { ChevronDown, GripVertical, Phone, StickyNote, UsersRound } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { Panel } from '@/components/ui/section';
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
      <h2 className="text-heading mb-3">{title}</h2>
      {tickets.length === 0 && empty && (
        <Panel>
          <EmptyState icon={UsersRound} title={empty} />
        </Panel>
      )}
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
          <ul className="border-border bg-surface divide-border-subtle @container divide-y overflow-hidden rounded-xl border empty:hidden">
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
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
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
      className={cn('bg-surface', isDragging && 'shadow-float relative z-10')}
    >
      <div className="flex min-h-17 items-center gap-3 px-4 py-2.5 @max-md:flex-wrap @max-md:gap-y-3">
        {canReorder && (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={dragLabel}
            className="text-muted hover:text-foreground -ms-3 -me-2 flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg active:cursor-grabbing"
          >
            <GripVertical aria-hidden className="size-5" />
          </button>
        )}
        <span className="font-display min-w-12 text-2xl font-semibold tabular-nums">
          <bdi>{ticket.code}</bdi>
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 leading-snug font-semibold">
            <span className="max-w-full truncate">{ticket.customerName ?? t('noName')}</span>
            {ticket.isPriority && <Tag className="bg-accent">{t('priority')}</Tag>}
            {ticket.needsCheckIn && (
              <Tag className="bg-warning-soft text-warning-foreground">{t('notHere')}</Tag>
            )}
          </p>
          <p className="text-muted text-sm">
            {details.map((detail, index) => (
              <span key={index}>
                {index > 0 && ' · '}
                <bdi>{detail}</bdi>
              </span>
            ))}
          </p>
          {ticket.note && (
            <p className="text-secondary mt-0.5 flex items-start gap-1.5 text-sm">
              <StickyNote aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>{ticket.note}</span>
            </p>
          )}
        </div>
        {recallTo && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            className="@max-md:order-last @max-md:mb-1 @max-md:w-full"
            onClick={() => run(`/tickets/${ticket.id}/recall`, { counterId: recallTo })}
          >
            {t('recall')}
          </Button>
        )}
        {hasDetails && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${t('details')} · ${ticket.code}`}
            aria-expanded={isOpen}
            aria-controls={id}
            className="-me-2 shrink-0"
            onClick={() => setIsOpen(!isOpen)}
          >
            <ChevronDown
              aria-hidden
              className={cn('size-5 transition-transform', isOpen && 'rotate-180')}
            />
          </Button>
        )}
      </div>
      {isOpen && (
        <div id={id} className="bg-background animate-rise space-y-4 px-4 py-4 sm:px-5">
          {ticket.answer && <p>{ticket.answer}</p>}
          <div className="flex flex-col gap-2 empty:hidden sm:flex-row sm:flex-wrap">
            {ticket.phone && (
              <a
                href={`tel:${ticket.phone}`}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <Phone aria-hidden className="size-4" />
                <bdi dir="ltr">{ticket.phone}</bdi>
              </a>
            )}
            {ticket.needsCheckIn && !recallTo && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => run(`/tickets/${ticket.id}/check-in`)}
              >
                {t('isHere')}
              </Button>
            )}
            {canReorder && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() =>
                  run(`/tickets/${ticket.id}/priority`, { isPriority: !ticket.isPriority })
                }
              >
                {t(ticket.isPriority ? 'removePriority' : 'givePriority')}
              </Button>
            )}
          </div>
          {canTransfer && <TransferForm ticketId={ticket.id} setup={setup} run={run} />}
          {canWriteNotes && <NoteForm ticket={ticket} run={run} />}
        </div>
      )}
    </li>
  );
}

const Tag = ({ className, children }: { className: string; children: string }) => (
  <span className={cn('text-caption rounded-md px-2 py-0.5', className)}>{children}</span>
);

function NoteForm({ ticket, run }: { ticket: StaffTicket; run: Run }) {
  const t = useTranslations('console');
  const common = useTranslations('common');
  const { form, submit } = useAppForm(noteSchema, { note: ticket.note ?? '' }, (body) =>
    run(`/tickets/${ticket.id}/note`, body, 'PATCH'),
  );
  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-3">
      <Field form={form} name="note" label={t('note')} hint={t('noteHint')} />
      <FormFooter form={form}>{common('save')}</FormFooter>
    </form>
  );
}
