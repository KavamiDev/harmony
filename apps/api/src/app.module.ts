import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { MailModule } from "@nestjs/mail";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "./auth/auth.module";
import { BillingModule } from "./billing/billing.module";
import { CalendarModule } from "./calendar/calendar.module";
import { DocumentModule } from "./documents/document.module";
import { FamilyModule } from "./family/family.module";
import { HealthController } from "./health/health.controller";
import { mailTransport } from "./mail.config";
import { ChildMailModule } from "./mails/mail.module";
import { MessageModule } from "./messages/message.module";
import { NotificationModule } from "./notifications/notification.module";
import { PrismaModule } from "./prisma/prisma.module";
import { StorageModule } from "./storage/storage.module";

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    MailModule.forRoot({
      isGlobal: true,
      transport: mailTransport(),
      from: process.env.MAIL_FROM ?? "Harmony <no-reply@harmony.local>",
    }),
    PrismaModule,
    NotificationModule,
    BillingModule,
    AuthModule,
    FamilyModule,
    CalendarModule,
    MessageModule,
    ChildMailModule,
    StorageModule,
    DocumentModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
