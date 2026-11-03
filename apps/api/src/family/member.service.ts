import { canWrite, planStatus } from "@harmony/domain";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { abilityFor } from "./ability";

export type MemberContext = Awaited<ReturnType<MemberService["context"]>>;

/** The signed-in parent's family, child and rights. Every family route starts here. */
@Injectable()
export class MemberService {
  constructor(private readonly prisma: PrismaService) {}

  async context(userId: string) {
    const member = await this.prisma.member.findUnique({
      where: { userId },
      include: {
        family: {
          include: {
            children: { orderBy: { createdAt: "asc" }, take: 1 },
            _count: { select: { members: true } },
          },
        },
      },
    });
    const child = member?.family.children[0];
    if (!member || !child) throw new ForbiddenException("Créez d'abord votre famille.");
    const { family } = member;
    const writable = canWrite(
      planStatus(
        {
          trial_ends_at: family.trialEndsAt.toISOString(),
          paid_until: family.paidUntil?.toISOString() ?? null,
        },
        Date.now(),
      ),
    );
    return {
      userId,
      familyId: family.id,
      childId: child.id,
      parents: family._count.members,
      ability: abilityFor({ userId, familyId: family.id, canWrite: writable }),
    };
  }
}
