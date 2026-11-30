import { buildEmail, describeChange, isThrottled, type Notice } from "@harmony/domain";
import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { dayOrNull } from "../common/day";
import type { Notification, NotificationKind } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationMailer } from "./notification.mailer";

const BATCH = 50;
const MAX_ATTEMPTS = 5;
/** A failed send is tried again after this, and so is one whose sender crashed. */
const RETRY_AFTER = "5 minutes";
const SWEEP_MS = 60_000;

type Claimed = Pick<Notification, "id" | "familyId" | "recipient" | "kind" | "refId" | "attempts">;

/**
 * Empties the notification outbox: woken after each commit, and every minute for retries.
 * Rows are claimed atomically (`SKIP LOCKED`), so several API instances never send twice.
 */
@Injectable()
export class NotificationSender implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(NotificationSender.name);
  private timer?: NodeJS.Timeout;
  private running: Promise<void> | null = null;
  private again = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: NotificationMailer,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => this.wake(), SWEEP_MS);
    this.timer.unref();
    this.wake();
  }

  /** Before Prisma disconnects: a send in progress finishes and records its result. */
  async beforeApplicationShutdown() {
    clearInterval(this.timer);
    await this.running;
  }

  /** One run at a time; a wake during a run starts another one right after. */
  wake() {
    if (this.running) {
      this.again = true;
      return;
    }
    this.running = this.drain()
      .catch((error) => this.logger.error(error))
      .finally(() => {
        this.running = null;
        if (this.again) {
          this.again = false;
          this.wake();
        }
      });
  }

  private async drain() {
    for (;;) {
      const batch = await this.claim();
      for (const n of batch) await this.deliver(n);
      if (batch.length < BATCH) return;
    }
  }

  private claim() {
    return this.prisma.$queryRaw<Claimed[]>`
      UPDATE "Notification" SET "claimedAt" = now()
      WHERE id IN (
        SELECT id FROM "Notification"
        WHERE "sentAt" IS NULL AND attempts < ${MAX_ATTEMPTS}
          AND ("claimedAt" IS NULL OR "claimedAt" < now() - ${RETRY_AFTER}::interval)
        ORDER BY "createdAt" LIMIT ${BATCH}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, "familyId", recipient, kind, "refId", attempts`;
  }

  private async deliver(n: Claimed) {
    const done = (skipped?: "throttled" | "gone") =>
      this.prisma.notification.update({
        where: { id: n.id },
        data: { sentAt: new Date(), skipped },
      });
    try {
      const last = await this.prisma.notification.findFirst({
        where: { recipient: n.recipient, kind: n.kind, skipped: null, sentAt: { not: null } },
        orderBy: { sentAt: "desc" },
        select: { sentAt: true },
      });
      if (isThrottled(noticeKind(n.kind), last?.sentAt ?? null, Date.now())) {
        await done("throttled");
        return;
      }

      const [recipient, notice] = await Promise.all([
        this.prisma.member.findFirst({
          where: { userId: n.recipient, familyId: n.familyId },
          select: { user: { select: { email: true } } },
        }),
        this.notice(n),
      ]);
      // The parent left the family, or what was announced is gone.
      if (!recipient || !notice) {
        await done("gone");
        return;
      }

      await this.mailer.send(recipient.user.email, buildEmail(notice));
      await done();
    } catch (error) {
      this.logger.error(`notification ${n.id}: ${error}`);
      // `claimedAt` stays set: the next sweep after RETRY_AFTER tries again.
      await this.prisma.notification.update({
        where: { id: n.id },
        data: { attempts: n.attempts + 1 },
      });
    }
  }

  private async notice(n: Claimed): Promise<Notice | null> {
    const [members, child] = await Promise.all([
      this.prisma.member.findMany({
        where: { familyId: n.familyId },
        select: { userId: true, displayName: true, side: true },
      }),
      this.prisma.child.findFirst({
        where: { familyId: n.familyId },
        orderBy: { createdAt: "asc" },
        select: { firstName: true },
      }),
    ]);
    const nameOf = (userId: string | null) =>
      members.find((m) => m.userId === userId)?.displayName ?? "L'autre parent";
    const bySide = (side: "A" | "B") =>
      members.find((m) => m.side === side)?.displayName ?? "l'autre parent";
    const base = {
      appUrl: process.env.WEB_URL ?? "http://localhost:3000",
      child: child?.firstName ?? "votre enfant",
    };

    switch (n.kind) {
      case "MAIL": {
        const mail = await this.prisma.mail.findUnique({ where: { id: n.refId } });
        return (
          mail && {
            ...base,
            kind: "mail",
            from: mail.fromName || mail.fromAddr,
            subject: mail.subject,
          }
        );
      }
      case "MESSAGE": {
        const message = await this.prisma.message.findUnique({ where: { id: n.refId } });
        return (
          message && {
            ...base,
            kind: "message",
            author: nameOf(message.authorId),
            body: message.body,
          }
        );
      }
      case "CHANGE":
      case "CHANGE_ANSWERED": {
        const c = await this.prisma.custodyChange.findUnique({ where: { id: n.refId } });
        if (!c) return null;
        const description = describeChange(
          {
            kind: c.kind.toLowerCase(),
            start_date: dayOrNull(c.startDate),
            end_date: dayOrNull(c.endDate),
            side: c.side,
            cycle: c.cycle,
            handover_time: c.handoverTime,
          },
          { A: bySide("A"), B: bySide("B") },
          base.child,
        );
        return n.kind === "CHANGE"
          ? { ...base, kind: "change", author: nameOf(c.proposedBy), description, note: c.note }
          : {
              ...base,
              kind: "change_answered",
              author: nameOf(c.decidedBy),
              accepted: c.status === "ACCEPTED",
              description,
            };
      }
    }
  }
}

const noticeKind = (kind: NotificationKind) => kind.toLowerCase() as Notice["kind"];
