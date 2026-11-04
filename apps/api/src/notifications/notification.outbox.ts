import { Injectable } from "@nestjs/common";
import type { NotificationKind, Prisma } from "../generated/prisma/client";
import { NotificationSender } from "./notification.sender";

/** Each kind follows one switch in the parent's settings. */
const SETTING = {
  MAIL: "notifyMail",
  MESSAGE: "notifyMessage",
  CHANGE: "notifyChange",
  CHANGE_ANSWERED: "notifyChange",
} as const satisfies Record<NotificationKind, keyof Prisma.MemberWhereInput>;

type Queued = {
  familyId: string;
  kind: NotificationKind;
  refId: string;
  /** Everyone in the family but this parent (the author), or only this one. */
  except?: string;
  only?: string;
};

/**
 * Notification mails are queued in the same transaction as what they announce:
 * a message is never saved without its notice, nor a notice without its message.
 */
@Injectable()
export class NotificationOutbox {
  constructor(private readonly sender: NotificationSender) {}

  async queue(tx: Prisma.TransactionClient, { familyId, kind, refId, except, only }: Queued) {
    const members = await tx.member.findMany({
      where: {
        familyId,
        [SETTING[kind]]: true,
        ...(only ? { userId: only } : except ? { userId: { not: except } } : {}),
      },
      select: { userId: true },
    });
    if (members.length === 0) return;
    await tx.notification.createMany({
      data: members.map((m) => ({ familyId, recipient: m.userId, kind, refId })),
      skipDuplicates: true,
    });
  }

  /** To call once the transaction has committed. */
  flush() {
    this.sender.wake();
  }
}
