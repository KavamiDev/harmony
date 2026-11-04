import { buildICS, feedWindow, hashToken, isFeedToken, newFeedToken } from "@harmony/domain";
import { Injectable, NotFoundException } from "@nestjs/common";
import { day } from "../common/day";
import type { MemberContext } from "../family/member.service";
import { PrismaService } from "../prisma/prisma.service";

const apiUrl = () => process.env.API_URL ?? "http://localhost:4000";

/**
 * A private link per parent, for Google Agenda or Apple Calendar: custody and appointments.
 * Anyone holding the link can read the calendar, so it can be replaced or revoked.
 */
@Injectable()
export class FeedService {
  constructor(private readonly prisma: PrismaService) {}

  async status(member: MemberContext) {
    const feed = await this.prisma.calendarFeed.findUnique({ where: { userId: member.userId } });
    return { active: feed !== null, createdAt: feed?.createdAt ?? null };
  }

  /** A new link replaces the previous one, which stops working. The URL is shown once. */
  async renew(member: MemberContext) {
    const token = newFeedToken();
    const data = { tokenHash: await hashToken(token), createdAt: new Date() };
    await this.prisma.calendarFeed.upsert({
      where: { userId: member.userId },
      create: { userId: member.userId, ...data },
      update: data,
    });
    return { url: `${apiUrl()}/ical/${token}.ics` };
  }

  async revoke(member: MemberContext) {
    await this.prisma.calendarFeed.deleteMany({ where: { userId: member.userId } });
  }

  /** Public: the token is the only key. A parent who left the family reads nothing. */
  async ics(token: string) {
    if (!isFeedToken(token)) throw new NotFoundException();
    const feed = await this.prisma.calendarFeed.findUnique({
      where: { tokenHash: await hashToken(token) },
      select: { user: { select: { member: { select: { familyId: true } } } } },
    });
    const familyId = feed?.user.member?.familyId;
    if (!familyId) throw new NotFoundException();

    const now = Date.now();
    const { from, to } = feedWindow(now);
    const [child, members, overrides, events] = await Promise.all([
      this.prisma.child.findFirstOrThrow({
        where: { familyId },
        orderBy: { createdAt: "asc" },
        include: { plan: true },
      }),
      this.prisma.member.findMany({
        where: { familyId },
        select: { displayName: true, side: true },
      }),
      this.prisma.custodyChange.findMany({
        where: { familyId, kind: "OVERRIDE", status: "ACCEPTED" },
      }),
      this.prisma.event.findMany({
        where: {
          familyId,
          startsAt: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T23:59:59Z`) },
        },
      }),
    ]);
    const plan = child.plan;
    if (!plan) throw new NotFoundException();
    const nameOf = (side: "A" | "B") =>
      members.find((m) => m.side === side)?.displayName ?? "l'autre parent";

    return buildICS({
      child: child.firstName,
      names: { A: nameOf("A"), B: nameOf("B") },
      plan: { cycle: plan.cycle, anchor: day(plan.anchor) },
      overrides: overrides.map((o) => ({
        start_date: day(o.startDate as Date),
        end_date: day(o.endDate as Date),
        side: o.side as string,
        decided_at: o.decidedAt?.toISOString() ?? null,
      })),
      events: events.map((e) => ({
        id: e.id,
        title: e.title,
        starts_at: e.startsAt.toISOString(),
        ends_at: e.endsAt?.toISOString() ?? null,
        all_day: e.allDay,
        place: e.place,
        notes: e.notes,
      })),
      from,
      to,
      now,
    });
  }
}
