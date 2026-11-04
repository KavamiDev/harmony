import { Injectable, NotFoundException } from "@nestjs/common";
import type { PageDto } from "../common/page";
import { isDuplicate } from "../common/prisma-errors";
import { authorize } from "../family/ability";
import type { MemberContext } from "../family/member.service";
import { NotificationOutbox } from "../notifications/notification.outbox";
import { PrismaService } from "../prisma/prisma.service";
import type { InboundDocumentDto, InboundMailDto } from "./mail.schemas";

/**
 * The child's mail: written by the mail-in Worker, read by both parents.
 * Mail keeps arriving when the family is read-only: a school mail is never lost.
 */
@Injectable()
export class MailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationOutbox,
  ) {}

  async findChild(mailLocal: string) {
    const child = await this.prisma.child.findUnique({
      where: { mailLocal },
      select: { id: true, familyId: true },
    });
    if (!child) throw new NotFoundException();
    return child;
  }

  /** `id: null` when this Message-ID is already stored: the mail was delivered twice. */
  async receive(dto: InboundMailDto) {
    const child = await this.prisma.child.findUnique({ where: { id: dto.childId } });
    if (!child) throw new NotFoundException();
    try {
      const mail = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.mail.create({
          data: { ...dto, familyId: child.familyId },
          select: { id: true },
        });
        await this.notifications.queue(tx, {
          familyId: child.familyId,
          kind: "MAIL",
          refId: saved.id,
        });
        return saved;
      });
      this.notifications.flush();
      return mail;
    } catch (error) {
      if (isDuplicate(error)) return { id: null };
      throw error;
    }
  }

  /** Filed under "other"; the Worker may send it again after a crash, nothing doubles. */
  async attach(dto: InboundDocumentDto) {
    const mail = await this.prisma.mail.findUnique({ where: { id: dto.mailId } });
    if (!mail) throw new NotFoundException();
    const document = { ...dto, familyId: mail.familyId, category: "OTHER" as const };
    await this.prisma.document.upsert({
      where: { objectKey: dto.objectKey },
      create: document,
      update: {},
    });
  }

  list(member: MemberContext, page: PageDto) {
    return this.prisma.mail.findMany({
      where: {
        familyId: member.familyId,
        ...(page.before ? { receivedAt: { lt: new Date(page.before) } } : {}),
      },
      orderBy: { receivedAt: "desc" },
      take: page.limit,
      select: { id: true, fromAddr: true, fromName: true, subject: true, receivedAt: true },
    });
  }

  async one(member: MemberContext, id: string) {
    const mail = await this.prisma.mail.findUnique({
      where: { id },
      include: {
        documents: { select: { id: true, name: true, size: true, mime: true, category: true } },
      },
    });
    return authorize(member.ability, "read", "Mail", mail);
  }
}
