import { ForbiddenException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { NotificationSettingsDto } from "./notification.schemas";

const SETTINGS = { notifyMail: true, notifyMessage: true, notifyChange: true } as const;

/** Each parent chooses what they hear about, even when the family is read-only. */
@Injectable()
export class NotificationSettings {
  constructor(private readonly prisma: PrismaService) {}

  async read(userId: string) {
    const member = await this.prisma.member.findUnique({ where: { userId }, select: SETTINGS });
    if (!member) throw new ForbiddenException("Créez d'abord votre famille.");
    return { mail: member.notifyMail, message: member.notifyMessage, change: member.notifyChange };
  }

  async update(userId: string, body: NotificationSettingsDto) {
    const { count } = await this.prisma.member.updateMany({
      where: { userId },
      data: { notifyMail: body.mail, notifyMessage: body.message, notifyChange: body.change },
    });
    if (count === 0) throw new ForbiddenException("Créez d'abord votre famille.");
    return this.read(userId);
  }
}
