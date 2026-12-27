import { z } from 'zod';
import type { OpeningHours } from './accounts.js';
import type { PublicBusiness } from './entry-points.js';
import { visitorLocationSchema } from './branches.js';
import { DEFAULT_LOCALE, type Locale, LOCALES } from './locales.js';

export const QUEUE_STATES = ['OPEN', 'PAUSED', 'CLOSED'] as const;
export type QueueState = (typeof QUEUE_STATES)[number];
export const TICKET_STATUSES = [
  'WAITING',
  'CALLED',
  'SERVING',
  'SERVED',
  'NO_SHOW',
  'CANCELLED',
  'EXPIRED',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketSource = 'QR' | 'NFC' | 'STAFF' | 'REMOTE';

/** Text written by the business in one or more languages. */
export type LocalizedText = Partial<Record<Locale, string>>;
const localized = (max: number) =>
  z
    .partialRecord(z.enum(LOCALES), z.string().trim().max(max, 'tooLong'))
    .transform(
      (value) =>
        Object.fromEntries(Object.entries(value).filter(([, text]) => text)) as LocalizedText,
    );
const requiredText = (max: number) =>
  localized(max).refine((value) => Object.keys(value).length > 0, 'required');
/** Nothing written in any language means "none". */
const optionalText = (max: number) =>
  localized(max)
    .nullable()
    .transform((value) => (value && Object.keys(value).length > 0 ? value : null));

/** The visitor's language, or the closest one the business wrote. */
export function localize(text: LocalizedText | null | undefined, locale: Locale): string {
  if (!text) return '';
  return text[locale] ?? text[DEFAULT_LOCALE] ?? Object.values(text)[0] ?? '';
}

/** "20 123 456" → "+21620123456". Null when it can't be a phone number. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s().-]/g, '').replace(/^00/, '+');
  if (/^\d{8}$/.test(digits)) return `+216${digits}`;
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
export const phoneSchema = z
  .string()
  .trim()
  .max(30, 'phone')
  .transform((value, context) => {
    if (!value) return null;
    const normalized = normalizePhone(value);
    if (!normalized) context.addIssue({ code: 'custom', message: 'phone' });
    return normalized;
  });

const id = z.string().min(1, 'required').max(40);
const service = {
  name: requiredText(60),
  avgMinutes: z.coerce.number('minutes').int('minutes').min(1, 'minutes').max(480, 'minutes'),
};
const settings = {
  name: requiredText(60),
  prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{0,2}$/, 'prefix'),
  maxSize: z.number('number').int('number').min(1, 'number').max(1000, 'number').nullable(),
  phoneRequired: z.boolean(),
  question: optionalText(120),
  waitingMessage: optionalText(300),
  noShowAfterMin: z.coerce.number('minutes').int('minutes').min(1, 'minutes').max(30, 'minutes'),
  autoCallNext: z.boolean(),
  autoClose: z.boolean(),
  smsAlmost: z.boolean(),
  smsCalled: z.boolean(),
  /** WhatsApp first, SMS when it fails. */
  useWhatsapp: z.boolean(),
  /** Customers may join from anywhere, then scan the code at the door. */
  allowRemote: z.boolean(),
  checkInMin: z.coerce.number('minutes').int('minutes').min(1, 'minutes').max(60, 'minutes'),
  /** Metres. Empty: no location check. */
  maxDistance: z.number('number').int('number').min(50, 'number').max(5000, 'number').nullable(),
  voices: z.array(z.enum(LOCALES)).transform((values) => [...new Set(values)]),
  branchId: z.string().min(1).max(40),
};

export const createQueueSchema = z.object({
  name: settings.name,
  prefix: settings.prefix.default(''),
  services: z.array(z.object(service)).min(1, 'required').max(30),
  /** Name of the first counter, when the business has none yet. */
  counterLabel: z.string().trim().min(1, 'required').max(40, 'tooLong').default('1'),
  /** Empty: the first branch. */
  branchId: settings.branchId.optional(),
});
export const updateQueueSchema = z.object(settings).partial();
export const createServiceSchema = z.object(service);
export const updateServiceSchema = z.object({ ...service, isActive: z.boolean() }).partial();

const counter = {
  label: z.string().trim().min(1, 'required').max(40, 'tooLong'),
  /** Set when the counter is a person customers can ask for. */
  memberId: z
    .string()
    .max(40)
    .nullable()
    .transform((value) => value || null),
  queueIds: z.array(id).max(50),
};
export const createCounterSchema = z.object({
  label: counter.label,
  memberId: counter.memberId.default(null),
  queueIds: counter.queueIds,
});
export const updateCounterSchema = z.object({ ...counter, isActive: z.boolean() }).partial();

export const callNextSchema = z.object({ counterId: id });
export const recallSchema = z.object({ counterId: id });

/** Empty when nothing was chosen in a form. */
const optionalId = z
  .string()
  .max(40)
  .nullish()
  .transform((value) => value || null);
const customer = {
  serviceId: optionalId,
  preferredCounterId: optionalId,
  customerName: z
    .string()
    .trim()
    .max(60, 'tooLong')
    .nullish()
    .transform((value) => value || null),
  phone: phoneSchema.nullish().transform((value) => value ?? null),
};
export const walkInSchema = z.object(customer);
export const joinSchema = z.object({
  ...customer,
  answer: z
    .string()
    .trim()
    .max(200, 'tooLong')
    .nullish()
    .transform((value) => value || null),
  locale: z.enum(LOCALES),
  location: visitorLocationSchema.nullish(),
});
export const noteSchema = z.object({
  note: z
    .string()
    .trim()
    .max(300, 'tooLong')
    .transform((value) => value || null),
});
export const prioritySchema = z.object({ isPriority: z.boolean() });
/** Empty: first in line. */
export const moveSchema = z.object({ afterId: id.nullable() });
/** To another service, of this queue or another one of the business. */
export const transferSchema = z.object({ serviceId: id, counterId: optionalId });
/** Browsers only use these push services. The API sends requests to this address, so no others. */
const PUSH_HOSTS =
  /^([\w-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
export const pushSubscriptionSchema = z.object({
  endpoint: z
    .url()
    .max(1000)
    .refine((value) => {
      const { protocol, hostname, port } = new URL(value);
      return protocol === 'https:' && port === '' && PUSH_HOSTS.test(hostname);
    }, 'invalid'),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(10).max(100) }),
});
export type TicketInput = z.output<typeof walkInSchema> & { answer?: string | null };

export interface QueueSettings {
  id: string;
  name: LocalizedText;
  state: QueueState;
  prefix: string;
  maxSize: number | null;
  phoneRequired: boolean;
  question: LocalizedText | null;
  waitingMessage: LocalizedText | null;
  noShowAfterMin: number;
  autoCallNext: boolean;
  autoClose: boolean;
  smsAlmost: boolean;
  smsCalled: boolean;
  useWhatsapp: boolean;
  allowRemote: boolean;
  checkInMin: number;
  maxDistance: number | null;
  voices: Locale[];
  branchId: string;
  /** A TV link exists. The link itself is only shown when it is created. */
  hasDisplay: boolean;
  services: ServiceSettings[];
  counterIds: string[];
}
export interface ServiceSettings {
  id: string;
  name: LocalizedText;
  avgMinutes: number;
  isActive: boolean;
}
export interface CounterSettings {
  id: string;
  label: string;
  memberId: string | null;
  isActive: boolean;
  queueIds: string[];
}
export interface QueueSetup {
  queues: QueueSettings[];
  counters: CounterSettings[];
  branches: { id: string; name: string }[];
  /** The page for customers. Add `/{queue id}` for one queue. */
  publicUrl: string;
  /** Message services connected to Dowr. */
  channels: { sms: boolean; whatsapp: boolean };
}

/** What staff see. Never sent to customers or to the TV. */
export interface StaffTicket {
  id: string;
  code: string;
  status: TicketStatus;
  source: TicketSource;
  service: LocalizedText;
  customerName: string | null;
  phone: string | null;
  answer: string | null;
  note: string | null;
  preferredCounterId: string | null;
  isPriority: boolean;
  /** Joined online and has not scanned the code at the door yet. */
  needsCheckIn: boolean;
  joinedAt: string;
  calledAt: string | null;
  comingAt: string | null;
  startedAt: string | null;
  /** While called: when the ticket becomes a no-show. */
  noShowAt: string | null;
}
export interface LiveQueue {
  id: string;
  name: LocalizedText;
  state: QueueState;
  /** The server's clock: a tablet's own clock may be wrong. */
  now: string;
  canWriteNotes: boolean;
  canReorder: boolean;
  canTransfer: boolean;
  /** Today's tickets of the whole business, and the plan's limit. */
  ticketsToday: number;
  ticketLimit: number | null;
  servedToday: number;
  counters: { id: string; label: string; current: StaffTicket | null; needsAttention: boolean }[];
  waiting: (StaffTicket & { waitMinutes: number })[];
  /** Latest first: they can be called again. */
  noShows: StaffTicket[];
}
/** The customer's own ticket. No name, phone, note or answer. */
export interface TicketView {
  code: string;
  /** Changes when staff send the customer to another service. */
  serviceId: string;
  status: TicketStatus;
  ahead: number;
  waitMinutes: number;
  counter: string | null;
  calledAt: string | null;
  comingAt: string | null;
  /** Joined online: must scan the code at the door. */
  needsCheckIn: boolean;
}

export type MessageChannel = 'SMS' | 'WHATSAPP';

/** Why nobody can join right now. DAY_FULL: the plan's daily limit is reached. */
export type JoinBlock = 'CLOSED' | 'PAUSED' | 'FULL' | 'DAY_FULL';
export interface PublicQueueSummary {
  id: string;
  name: LocalizedText;
  blocked: JoinBlock | null;
  waiting: number;
  waitMinutes: number;
  /** Null when the business has only one. */
  branch: { id: string; name: string; address: string | null } | null;
}
export interface PublicQueue extends PublicQueueSummary {
  business: PublicBusiness;
  openingHours: OpeningHours | null;
  services: { id: string; name: LocalizedText; avgMinutes: number }[];
  /** People the customer may ask for. Empty when the plan doesn't include it. */
  persons: { id: string; label: string }[];
  phoneRequired: boolean;
  /** What a customer who leaves a phone number gets. */
  messages: MessageChannel | null;
  question: LocalizedText | null;
  /** False: the visitor must scan the code first. */
  canJoin: boolean;
  /** Joining from anywhere: minutes to reach the door after the call. Null: they are at the door. */
  checkInMin: number | null;
  /** The phone must say where it is. */
  needsLocation: boolean;
  /** This device already has a ticket here. */
  myTicket: string | null;
}
export interface TicketDetails {
  ticket: TicketView;
  /** The service these details are about. */
  serviceId: string;
  business: PublicBusiness;
  queueName: LocalizedText;
  service: LocalizedText;
  waitingMessage: LocalizedText | null;
  canDelay: boolean;
  /** Public key for web push. Null when this ticket can't use it. */
  pushKey: string | null;
  /** This customer will also get a message. */
  messages: MessageChannel | null;
  /** Minutes to reach the door after the call, for people who joined online. */
  checkInMin: number;
  /** After the visit. Null when the plan doesn't include it. */
  thanks: { reviewUrl: string | null; feedbackSent: boolean } | null;
  realtimeUrl: string;
}
