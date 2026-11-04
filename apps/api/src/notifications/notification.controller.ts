import { CurrentUser } from "@nestjs/authentication";
import { Body, Controller, ForbiddenException, Get, Patch } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-user.provider";
import { bodyOf } from "../common/body-of";
import { ZodPipe } from "../common/zod.pipe";
import { PrismaService } from "../prisma/prisma.service";
import { type NotificationSettingsDto, notificationSettingsSchema } from "./notification.schemas";

const SETTINGS = { notifyMail: true, notifyMessage: true, notifyChange: true } as const;

/** Each parent chooses what they hear about, even when the family is read-only. */
@Controller("families/me/notifications")
export class NotificationController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async read(@CurrentUser() user: AuthUser) {
    return this.settings(user.id);
  }

  @Patch()
  @ApiBody(bodyOf(notificationSettingsSchema))
  async update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(notificationSettingsSchema)) body: NotificationSettingsDto,
  ) {
    const { count } = await this.prisma.member.updateMany({
      where: { userId: user.id },
      data: { notifyMail: body.mail, notifyMessage: body.message, notifyChange: body.change },
    });
    if (count === 0) throw new ForbiddenException("Créez d'abord votre famille.");
    return this.settings(user.id);
  }

  private async settings(userId: string) {
    const member = await this.prisma.member.findUnique({ where: { userId }, select: SETTINGS });
    if (!member) throw new ForbiddenException("Créez d'abord votre famille.");
    return { mail: member.notifyMail, message: member.notifyMessage, change: member.notifyChange };
  }
}
