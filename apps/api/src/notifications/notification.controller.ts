import { CurrentUser } from "@nestjs/authentication";
import { Body, Controller, Get, Patch } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-user.provider";
import { bodyOf } from "../common/body-of";
import { ZodPipe } from "../common/zod.pipe";
import { type NotificationSettingsDto, notificationSettingsSchema } from "./notification.schemas";
import { NotificationSettings } from "./notification.settings";

@Controller("families/me/notifications")
export class NotificationController {
  constructor(private readonly settings: NotificationSettings) {}

  @Get()
  read(@CurrentUser() user: AuthUser) {
    return this.settings.read(user.id);
  }

  @Patch()
  @ApiBody(bodyOf(notificationSettingsSchema))
  update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(notificationSettingsSchema)) body: NotificationSettingsDto,
  ) {
    return this.settings.update(user.id, body);
  }
}
