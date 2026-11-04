import {
  hashToken,
  INVITE_DAYS,
  inviteStatus,
  mailLocalBase,
  newInviteToken,
  nextMailLocal,
  planStatus,
  trialEnd,
} from "@harmony/domain";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { BillingService } from "../billing/billing.service";
import { day } from "../common/day";
import { isDuplicate } from "../common/prisma-errors";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateFamilyDto } from "./family.schemas";

const ALREADY_IN_FAMILY = "Vous faites déjà partie d'une famille.";
const MAIL_LOCAL_TRIES = 3;

@Injectable()
export class FamilyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
  ) {}

  /** First parent: the family, themself on side A, the child and the custody plan, in one go. */
  async create(userId: string, dto: CreateFamilyDto) {
    const base = mailLocalBase(dto.childFirstName, dto.childLastName) as string; // checked by the schema
    for (let attempt = 1; ; attempt++) {
      if (await this.findMember(userId)) throw new ConflictException(ALREADY_IN_FAMILY);
      const mailLocal = await this.freeMailLocal(base);
      try {
        return await this.prisma.family.create({
          data: {
            name: `Famille de ${dto.childFirstName}`,
            trialEndsAt: trialEnd(Date.now()),
            members: { create: { userId, displayName: dto.displayName, side: "A" } },
            children: {
              create: {
                firstName: dto.childFirstName,
                mailLocal,
                plan: {
                  create: { cycle: dto.cycle, anchor: new Date(dto.anchor), handoverTime: "18:00" },
                },
              },
            },
          },
          select: { id: true },
        });
      } catch (error) {
        // Another family took the same address in the meantime: take the next number.
        if (!isDuplicate(error) || attempt === MAIL_LOCAL_TRIES) throw error;
      }
    }
  }

  async mine(userId: string) {
    const member = await this.findMember(userId);
    if (!member) throw new NotFoundException("Aucune famille.");
    const family = await this.prisma.family.findUniqueOrThrow({
      where: { id: member.familyId },
      include: {
        members: { select: { displayName: true, side: true }, orderBy: { side: "asc" } },
        children: { include: { plan: true }, orderBy: { createdAt: "asc" }, take: 1 },
      },
    });
    const child = family.children[0];
    return {
      id: family.id,
      name: family.name,
      plan: planStatus(
        {
          trial_ends_at: family.trialEndsAt.toISOString(),
          paid_until: family.paidUntil?.toISOString() ?? null,
        },
        Date.now(),
      ),
      trialEndsAt: family.trialEndsAt,
      paidUntil: family.paidUntil,
      ...this.billing.links(family.id),
      members: family.members,
      me: { userId, displayName: member.displayName, side: member.side },
      child: child && {
        id: child.id,
        firstName: child.firstName,
        mailLocal: child.mailLocal,
        address: `${child.mailLocal}@${process.env.MAIL_DOMAIN ?? "harmony.fr"}`,
        custody: child.plan && {
          cycle: child.plan.cycle,
          anchor: day(child.plan.anchor),
          handoverTime: child.plan.handoverTime,
        },
      },
    };
  }

  /** The token is shown once; only its hash is stored. */
  async invite(userId: string) {
    const member = await this.findMember(userId);
    if (!member) throw new ForbiddenException("Créez d'abord votre famille.");
    const token = newInviteToken();
    await this.prisma.invite.create({
      data: {
        tokenHash: await hashToken(token),
        familyId: member.familyId,
        createdBy: userId,
        expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      },
    });
    return { token };
  }

  /** Join page, before sign-in: who invites, for which child. Nothing else leaks. */
  async preview(token: string) {
    const invite = await this.findInvite(token);
    if (!invite) return { status: "invalid" as const };
    const [inviter, child] = await Promise.all([
      this.prisma.member.findUnique({ where: { userId: invite.createdBy } }),
      this.prisma.child.findFirst({
        where: { familyId: invite.familyId },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    return {
      status: await this.statusOf(invite),
      inviter: inviter?.displayName ?? null,
      child: child?.firstName ?? null,
    };
  }

  /** Second parent: consumes the invite and takes the free side (B, or A after a departure). */
  async accept(userId: string, token: string, displayName: string) {
    const invite = await this.findInvite(token);
    if (!invite) throw new NotFoundException("Invitation inconnue.");
    const status = await this.statusOf(invite);
    if (status !== "ok") throw new ConflictException(`Invitation ${status}.`);
    if (await this.findMember(userId)) throw new ConflictException(ALREADY_IN_FAMILY);
    try {
      await this.prisma.$transaction(async (tx) => {
        // Claiming the invite and the unique (family, side) keep two parents at most, even when racing.
        const claimed = await tx.invite.updateMany({
          where: { tokenHash: invite.tokenHash, usedAt: null },
          data: { usedAt: new Date(), usedBy: userId },
        });
        if (claimed.count === 0) throw new ConflictException("Invitation used.");
        const taken = await tx.member.findFirst({
          where: { familyId: invite.familyId },
          select: { side: true },
        });
        const side = taken?.side === "B" ? "A" : "B";
        await tx.member.create({ data: { familyId: invite.familyId, userId, displayName, side } });
      });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException("Famille complète.");
      throw error;
    }
    return { familyId: invite.familyId };
  }

  /** lea.martin, or lea.martin2, lea.martin3… when brothers, sisters or namesakes came first. */
  private async freeMailLocal(base: string) {
    const taken = await this.prisma.child.findMany({
      where: { mailLocal: { startsWith: base } },
      select: { mailLocal: true },
    });
    return nextMailLocal(
      base,
      taken.map((c) => c.mailLocal),
    );
  }

  private findMember(userId: string) {
    return this.prisma.member.findUnique({ where: { userId } });
  }

  private async findInvite(token: string) {
    return this.prisma.invite.findUnique({ where: { tokenHash: await hashToken(token) } });
  }

  private async statusOf(invite: { familyId: string; expiresAt: Date; usedAt: Date | null }) {
    const members = await this.prisma.member.count({ where: { familyId: invite.familyId } });
    return inviteStatus(
      { expires_at: invite.expiresAt.toISOString(), used_at: invite.usedAt?.toISOString() ?? null },
      members,
      Date.now(),
    );
  }
}
