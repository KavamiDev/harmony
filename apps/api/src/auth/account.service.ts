import { SignInService } from "@nestjs/authentication";
import { Injectable, Logger } from "@nestjs/common";
import { BillingService } from "../billing/billing.service";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";

/**
 * Deleting an account removes the parent. The family goes with its last parent,
 * files included; otherwise it stays with the other parent, shared history and all.
 */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly signIn: SignInService,
    private readonly storage: StorageService,
    private readonly billing: BillingService,
  ) {}

  async delete(userId: string) {
    const deletedFamily = await this.prisma.$transaction(async (tx) => {
      const member = await tx.member.findUnique({ where: { userId } });
      let familyGone: { id: string; stripeCustomerId: string | null } | null = null;
      if (member) {
        const others = await tx.member.count({
          where: { familyId: member.familyId, userId: { not: userId } },
        });
        if (others === 0) {
          familyGone = await tx.family.delete({
            where: { id: member.familyId },
            select: { id: true, stripeCustomerId: true },
          });
        } else {
          // Nobody would ever answer these, or the answer would reach nobody.
          await tx.custodyChange.updateMany({
            where: { familyId: member.familyId, status: "PENDING" },
            data: { status: "CANCELLED", decidedAt: new Date() },
          });
          // A link shared by the parent who left must not let someone in on their behalf.
          await tx.invite.deleteMany({
            where: { familyId: member.familyId, createdBy: userId, usedAt: null },
          });
        }
      }
      // Sessions, notifications and the calendar link go with the user.
      await tx.user.delete({ where: { id: userId } });
      return familyGone;
    });
    await this.signIn.signOut();
    if (deletedFamily) {
      await this.removeFiles(deletedFamily.id);
      if (deletedFamily.stripeCustomerId) await this.stopPaying(deletedFamily.stripeCustomerId);
    }
  }

  /** The family is gone already: a failure here is logged, never shown as a failed deletion. */
  private async stopPaying(customerId: string) {
    try {
      await this.billing.cancelSubscriptions(customerId);
    } catch (error) {
      this.logger.error(`subscription of ${customerId} not cancelled: ${error}`);
    }
  }

  /** After the commit: a file left behind is harmless, a row without its file is not. */
  private async removeFiles(familyId: string) {
    try {
      await this.storage.removeAll(`${familyId}/`);
    } catch (error) {
      this.logger.error(`files of family ${familyId} not removed: ${error}`);
    }
  }
}
