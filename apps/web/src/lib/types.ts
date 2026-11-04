// What the API returns, as the web app uses it.
import type { PlanStatus, Side } from "@harmony/domain";

export interface Family {
  id: string;
  name: string;
  plan: PlanStatus;
  trialEndsAt: string;
  paidUntil: string | null;
  paymentUrl: string | null;
  portalUrl: string | null;
  members: { displayName: string; side: Side }[];
  me: { userId: string; displayName: string; side: Side };
  child: {
    id: string;
    firstName: string;
    mailLocal: string;
    address: string;
    custody: { cycle: string; anchor: string; handoverTime: string };
  };
}

export interface Change {
  id: string;
  kind: "OVERRIDE" | "CYCLE";
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";
  startDate: string | null;
  endDate: string | null;
  side: Side | null;
  cycle: string | null;
  anchor: string | null;
  handoverTime: string | null;
  note: string | null;
  proposedBy: string | null;
  decidedBy: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  place: string | null;
  notes: string | null;
}

export interface Message {
  id: string;
  body: string;
  createdAt: string;
  /** Null once that parent has left. */
  author: { displayName: string; side: Side } | null;
}

export interface MailSummary {
  id: string;
  fromAddr: string;
  fromName: string | null;
  subject: string;
  receivedAt: string;
}

export interface Mail extends MailSummary {
  text: string;
  skippedAttachments: { name: string; reason: string }[];
  documents: { id: string; name: string; size: number; mime: string; category: Category }[];
}

export type Category = "SCHOOL" | "ADMIN" | "ACTIVITY" | "OTHER";

export interface Doc {
  id: string;
  name: string;
  size: number;
  mime: string;
  category: Category;
  mailId: string | null;
  createdAt: string;
}
