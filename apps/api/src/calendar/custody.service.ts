import { custodyRange } from "@harmony/domain";
import { ConflictException, Injectable } from "@nestjs/common";
import { day, dayOrNull } from "../common/day";
import { authorize, authorizeCreate } from "../family/ability";
import type { MemberContext } from "../family/member.service";
import type { CustodyChange, Prisma } from "../generated/prisma/client";
import { NotificationOutbox } from "../notifications/notification.outbox";
import { PrismaService } from "../prisma/prisma.service";
import type { ChangeDto, DayRangeDto } from "./calendar.schemas";

const RECENT_CHANGES = 300;

const toChange = (c: CustodyChange) => ({
  id: c.id,
  kind: c.kind,
  status: c.status,
  startDate: dayOrNull(c.startDate),
  endDate: dayOrNull(c.endDate),
  side: c.side,
  cycle: c.cycle,
  anchor: dayOrNull(c.anchor),
  handoverTime: c.handoverTime,
  note: c.note,
  proposedBy: c.proposedBy,
  decidedBy: c.decidedBy,
  createdAt: c.createdAt,
  decidedAt: c.decidedAt,
});

/**
 * Custody changes need both parents: one proposes, the other accepts or declines.
 * A parent alone in the family sees their change applied at once.
 */
@Injectable()
export class CustodyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationOutbox,
  ) {}

  /** Who has the child each day: the cycle, then accepted one-off changes on top. */
  async days(member: MemberContext, range: DayRangeDto) {
    const [plan, overrides] = await Promise.all([
      this.prisma.custodyPlan.findUniqueOrThrow({ where: { childId: member.childId } }),
      this.prisma.custodyChange.findMany({
        where: {
          childId: member.childId,
          kind: "OVERRIDE",
          status: "ACCEPTED",
          startDate: { lte: new Date(range.to) },
          endDate: { gte: new Date(range.from) },
        },
      }),
    ]);
    return custodyRange(
      { cycle: plan.cycle, anchor: day(plan.anchor) },
      range.from,
      range.to,
      overrides.map((o) => ({
        start_date: day(o.startDate as Date),
        end_date: day(o.endDate as Date),
        side: o.side as string,
        decided_at: o.decidedAt?.toISOString() ?? null,
      })),
    );
  }

  async list(member: MemberContext) {
    const changes = await this.prisma.custodyChange.findMany({
      where: { familyId: member.familyId },
      orderBy: { createdAt: "desc" },
      take: RECENT_CHANGES,
    });
    return changes.map(toChange);
  }

  async propose(member: MemberContext, dto: ChangeDto) {
    authorizeCreate(member.ability, "CustodyChange");
    const alone = member.parents < 2;
    const data: Prisma.CustodyChangeUncheckedCreateInput = {
      familyId: member.familyId,
      childId: member.childId,
      kind: dto.kind,
      note: dto.note,
      proposedBy: member.userId,
      ...(dto.kind === "OVERRIDE"
        ? { startDate: new Date(dto.startDate), endDate: new Date(dto.endDate), side: dto.side }
        : { cycle: dto.cycle, anchor: new Date(dto.anchor), handoverTime: dto.handoverTime }),
      ...(alone ? { status: "ACCEPTED", decidedBy: member.userId, decidedAt: new Date() } : {}),
    };
    const change = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.custodyChange.create({ data });
      if (alone) await this.apply(tx, saved);
      else
        await this.notifications.queue(tx, {
          familyId: member.familyId,
          kind: "CHANGE",
          refId: saved.id,
          except: member.userId,
        });
      return saved;
    });
    this.notifications.flush();
    return toChange(change);
  }

  /** The other parent decides. A decision is final. */
  async answer(member: MemberContext, id: string, accept: boolean) {
    const change = await this.prisma.custodyChange.findUnique({ where: { id } });
    authorize(member.ability, "answer", "CustodyChange", change);
    const decided = await this.prisma.$transaction(async (tx) => {
      const saved = await this.decide(tx, id, {
        status: accept ? "ACCEPTED" : "DECLINED",
        decidedBy: member.userId,
        decidedAt: new Date(),
      });
      if (accept) await this.apply(tx, saved);
      if (saved.proposedBy)
        await this.notifications.queue(tx, {
          familyId: member.familyId,
          kind: "CHANGE_ANSWERED",
          refId: saved.id,
          only: saved.proposedBy,
        });
      return saved;
    });
    this.notifications.flush();
    return toChange(decided);
  }

  /** The author withdraws a pending proposal. */
  async cancel(member: MemberContext, id: string) {
    const change = await this.prisma.custodyChange.findUnique({ where: { id } });
    authorize(member.ability, "cancel", "CustodyChange", change);
    const cancelled = await this.prisma.$transaction((tx) =>
      this.decide(tx, id, { status: "CANCELLED", decidedBy: member.userId, decidedAt: new Date() }),
    );
    return toChange(cancelled);
  }

  /** Only a pending change can be decided, and only once, even when both parents click together. */
  private async decide(
    tx: Prisma.TransactionClient,
    id: string,
    decision: Prisma.CustodyChangeUpdateManyMutationInput,
  ) {
    const { count } = await tx.custodyChange.updateMany({
      where: { id, status: "PENDING" },
      data: decision,
    });
    if (count === 0) throw new ConflictException("Ce changement a déjà été décidé.");
    return tx.custodyChange.findUniqueOrThrow({ where: { id } });
  }

  /** A new rhythm replaces the plan. One-off changes are read from the changes themselves. */
  private async apply(tx: Prisma.TransactionClient, change: CustodyChange) {
    if (change.kind !== "CYCLE") return;
    await tx.custodyPlan.update({
      where: { childId: change.childId },
      data: {
        cycle: change.cycle as string,
        anchor: change.anchor as Date,
        handoverTime: change.handoverTime as string,
      },
    });
  }
}
