import { type Locale, localize, type LocalizedText } from '@dowr/shared';
import type { Ticket } from '../generated/prisma/client.js';

interface Row extends Ticket {
  queue: { name: unknown; branch: { name: string } };
  service: { name: unknown };
  counter: { label: string } | null;
  handledBy: { user: { name: string } } | null;
}

const HEADERS: Record<Locale, string[]> = {
  fr: [
    'Date',
    'Numéro',
    'Lieu',
    'File',
    'Service',
    'Statut',
    'Arrivée par',
    'Arrivée',
    'Appel',
    'Fin',
    'Attente (min)',
    'Service (min)',
    'Guichet',
    'Équipe',
  ],
  ar: [
    'التاريخ',
    'الرقم',
    'الفرع',
    'الصف',
    'الخدمة',
    'الحالة',
    'طريقة الدخول',
    'الوصول',
    'النداء',
    'النهاية',
    'الانتظار (دقيقة)',
    'الخدمة (دقيقة)',
    'الشباك',
    'الفريق',
  ],
  en: [
    'Date',
    'Number',
    'Branch',
    'Queue',
    'Service',
    'Status',
    'Joined by',
    'Joined',
    'Called',
    'Finished',
    'Wait (min)',
    'Service (min)',
    'Counter',
    'Staff',
  ],
};
/** Excel splits columns on ";" where the comma is the decimal sign. */
const SEPARATOR: Record<Locale, string> = { fr: ';', ar: ';', en: ',' };

export function ticketsCsv(tickets: Row[], locale: Locale, timeZone: string): string {
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  });
  const time = (value: Date | null) => (value ? clock.format(value) : '');
  const minutes = (from: Date | null, to: Date | null) =>
    from && to ? String(Math.round((to.getTime() - from.getTime()) / 60_000)) : '';
  const text = (value: unknown) => localize(value as LocalizedText, locale);

  const rows = tickets.map((ticket) => [
    ticket.serviceDate.toISOString().slice(0, 10),
    ticket.displayCode,
    ticket.queue.branch.name,
    text(ticket.queue.name),
    text(ticket.service.name),
    ticket.status,
    ticket.source,
    time(ticket.joinedAt),
    time(ticket.calledAt),
    time(ticket.finishedAt),
    minutes(ticket.joinedAt, ticket.calledAt),
    ticket.status === 'SERVED'
      ? minutes(ticket.startedAt ?? ticket.calledAt, ticket.finishedAt)
      : '',
    ticket.counter?.label ?? '',
    ticket.handledBy?.user.name ?? '',
  ]);
  const lines = [HEADERS[locale], ...rows].map((row) => row.map(cell).join(SEPARATOR[locale]));
  // Excel needs the mark at the start to read Arabic and accents
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** A name such as "=1+1" must stay text: spreadsheets would run it as a formula. */
export function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",;\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
