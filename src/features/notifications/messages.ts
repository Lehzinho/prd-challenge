// Spec 08: what each simulated email / SMS says, and to whom. Pure, no DB.
import type { BookingStatus, Channel, DepositStatus, MessageKind, Role } from "@prisma/client";
import { formatBRL } from "@/lib/money";
import { formatDate, formatTime, localDateOf } from "@/lib/time";

type Party = { id: string; name: string; email: string };

export type BookingForMessages = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  location: string;
  clientPhone: string;
  shareToken: string;
  status: BookingStatus;
  depositCents: number;
  depositStatus: DepositStatus;
  cancelledBy: Role | null;
  createdAt: Date;
  client: Party;
  photographer: Party;
};

export type OutboxDraft = {
  recipientId: string;
  bookingId: string;
  channel: Channel;
  kind: MessageKind;
  to: string;
  subject: string | null;
  body: string;
  dedupeKey: string;
};

export type EventKind = Exclude<MessageKind, "REMINDER">;

/** BR13: one message per booking, kind, recipient and channel. */
export const dedupeKey = (bookingId: string, kind: MessageKind, recipientId: string, channel: Channel) =>
  `${bookingId}:${kind}:${recipientId}:${channel}`;

const when = (b: BookingForMessages) =>
  `${formatDate(localDateOf(b.startsAt))}, ${formatTime(b.startsAt)}–${formatTime(b.endsAt)} (São Paulo time)`;

function email(b: BookingForMessages, kind: MessageKind, to: Party, subject: string, lines: string[]): OutboxDraft {
  return {
    recipientId: to.id,
    bookingId: b.id,
    channel: "EMAIL",
    kind,
    to: to.email,
    subject,
    body: [`Hi ${to.name},`, "", ...lines, "", "— Lenslink"].join("\n"),
    dedupeKey: dedupeKey(b.id, kind, to.id, "EMAIL"),
  };
}

/** N1 / BR12: every booking event emails both parties. */
export function buildEventMessages(kind: EventKind, b: BookingForMessages): OutboxDraft[] {
  const c = b.client;
  const p = b.photographer;
  const deposit = formatBRL(b.depositCents);
  const clientLink = `Your booking: /bookings/${b.id}`;
  const photographerLink = `Booking: /bookings/${b.id}`;
  const share = `Share link (no login needed, no phone shown): /booking/${b.shareToken}`;

  switch (kind) {
    case "REQUESTED":
      return [
        email(b, kind, c, `Booking request sent to ${p.name}`, [
          `Your request for a session with ${p.name} on ${when(b)} at ${b.location} was sent.`,
          `Deposit paid: ${deposit} (30%). ${p.name} will accept or decline it; if declined, you get a full refund.`,
          clientLink,
          share,
        ]),
        email(b, kind, p, `New booking request from ${c.name}`, [
          `${c.name} requested a session on ${when(b)} at ${b.location}.`,
          `Accept or decline it on your dashboard: /dashboard`,
          photographerLink,
        ]),
      ];
    case "ACCEPTED":
      return [
        email(b, kind, c, `${p.name} accepted your booking`, [
          `Your session on ${when(b)} at ${b.location} is confirmed.`,
          `Cancel 48 hours or more before the start for a full refund of the ${deposit} deposit.`,
          clientLink,
          share,
        ]),
        email(b, kind, p, `You accepted ${c.name}'s booking`, [`Confirmed: ${when(b)} at ${b.location}.`, photographerLink]),
      ];
    case "DECLINED":
      return [
        email(b, kind, c, `${p.name} declined your request`, [
          `Your request for ${when(b)} was declined. Your ${deposit} deposit is refunded in full.`,
          clientLink,
        ]),
        email(b, kind, p, `You declined ${c.name}'s request`, [`Declined: ${when(b)}. The client gets a full refund.`, photographerLink]),
      ];
    case "CANCELLED": {
      const by = b.cancelledBy === "PHOTOGRAPHER" ? p.name : c.name;
      const refund =
        b.depositStatus === "FORFEITED"
          ? `The ${deposit} deposit is not refunded (cancelled less than 48 hours before the session).`
          : `The ${deposit} deposit is refunded in full to the client.`;
      return [
        email(b, kind, c, `Booking on ${formatDate(localDateOf(b.startsAt))} cancelled`, [
          `The session on ${when(b)} was cancelled by ${by}.`,
          refund,
          clientLink,
        ]),
        email(b, kind, p, `Booking on ${formatDate(localDateOf(b.startsAt))} cancelled`, [
          `The session with ${c.name} on ${when(b)} was cancelled by ${by}.`,
          refund,
          photographerLink,
        ]),
      ];
    }
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * BR13 / A29: a reminder is due for a CONFIRMED session that has not started and starts within 24h
 * (exactly 24h counts), and only if it was booked at least 24h before its start (N3).
 */
export function dueForReminder(b: { status: BookingStatus; startsAt: Date; createdAt: Date }, now: Date): boolean {
  const untilStart = b.startsAt.getTime() - now.getTime();
  return (
    b.status === "CONFIRMED" &&
    untilStart > 0 &&
    untilStart <= DAY_MS &&
    b.startsAt.getTime() - b.createdAt.getTime() >= DAY_MS
  );
}

export const SMS_MAX = 160; // one SMS (A29)

/** Reminder SMS; the address is shortened with "…" so the whole text fits in one SMS. */
export function reminderSms(b: BookingForMessages): string {
  const text = (place: string) =>
    `Lenslink: reminder, photo session with ${b.photographer.name} on ${formatDate(localDateOf(b.startsAt))} at ${formatTime(b.startsAt)}, ${place}.`;
  const full = text(b.location);
  if (full.length <= SMS_MAX) return full;
  const room = Math.max(0, SMS_MAX - text("").length - 1);
  return text(`${b.location.slice(0, room).trimEnd()}…`).slice(0, SMS_MAX);
}

/** N3 + N4: email to both parties and one SMS to the client's phone. */
export function buildReminderMessages(b: BookingForMessages): OutboxDraft[] {
  const c = b.client;
  const p = b.photographer;
  return [
    email(b, "REMINDER", c, `Reminder: your session with ${p.name} is coming up`, [
      `Your session is on ${when(b)} at ${b.location}.`,
      `Your booking: /bookings/${b.id}`,
    ]),
    email(b, "REMINDER", p, `Reminder: session with ${c.name} is coming up`, [
      `Session on ${when(b)} at ${b.location}.`,
      `Booking: /bookings/${b.id}`,
    ]),
    {
      recipientId: c.id,
      bookingId: b.id,
      channel: "SMS",
      kind: "REMINDER",
      to: b.clientPhone,
      subject: null,
      body: reminderSms(b),
      dedupeKey: dedupeKey(b.id, "REMINDER", c.id, "SMS"),
    },
  ];
}
