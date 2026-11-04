import { Injectable } from "@nestjs/common";
import type { PageDto } from "../common/page";
import { authorizeCreate } from "../family/ability";
import type { MemberContext } from "../family/member.service";
import type { Message } from "../generated/prisma/client";
import { NotificationOutbox } from "../notifications/notification.outbox";
import { PrismaService } from "../prisma/prisma.service";
import { MessageFeed } from "./message-feed";

type Author = { displayName: string; side: string };

/** One thread per family. Messages are never edited nor deleted, even by their author. */
@Injectable()
export class MessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly feed: MessageFeed,
    private readonly notifications: NotificationOutbox,
  ) {}

  /** The latest messages before a date, oldest first. */
  async list(member: MemberContext, page: PageDto) {
    const [messages, authors] = await Promise.all([
      this.prisma.message.findMany({
        where: {
          familyId: member.familyId,
          ...(page.before ? { createdAt: { lt: new Date(page.before) } } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: page.limit,
      }),
      this.authorsOf(member.familyId),
    ]);
    return messages.reverse().map((m) => toMessage(m, authors));
  }

  async post(member: MemberContext, body: string) {
    authorizeCreate(member.ability, "Message");
    const [message, authors] = await Promise.all([
      this.prisma.$transaction(async (tx) => {
        const saved = await tx.message.create({
          data: { familyId: member.familyId, authorId: member.userId, body },
        });
        await this.notifications.queue(tx, {
          familyId: member.familyId,
          kind: "MESSAGE",
          refId: saved.id,
          except: member.userId,
        });
        return saved;
      }),
      this.authorsOf(member.familyId),
    ]);
    this.notifications.flush();
    const shown = toMessage(message, authors);
    this.feed.publish(member.familyId, shown);
    return shown;
  }

  stream(member: MemberContext) {
    return this.feed.forFamily(member.familyId);
  }

  private async authorsOf(familyId: string) {
    const members = await this.prisma.member.findMany({
      where: { familyId },
      select: { userId: true, displayName: true, side: true },
    });
    return new Map<string, Author>(
      members.map((m) => [m.userId, { displayName: m.displayName, side: m.side }]),
    );
  }
}

/** The author is null once that parent has left. */
const toMessage = (m: Message, authors: Map<string, Author>) => ({
  id: m.id,
  body: m.body,
  createdAt: m.createdAt,
  author: (m.authorId && authors.get(m.authorId)) || null,
});
