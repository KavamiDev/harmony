import { Global, Module } from "@nestjs/common";
import { NotificationController } from "./notification.controller";
import { NotificationMailer } from "./notification.mailer";
import { NotificationOutbox } from "./notification.outbox";
import { NotificationSender } from "./notification.sender";
import { NotificationSettings } from "./notification.settings";

/** Global: messages, the child's mail and custody changes all queue notices. */
@Global()
@Module({
  controllers: [NotificationController],
  providers: [NotificationMailer, NotificationOutbox, NotificationSender, NotificationSettings],
  exports: [NotificationOutbox],
})
export class NotificationModule {}
