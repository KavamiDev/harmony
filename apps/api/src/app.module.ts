import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { MailModule } from "@nestjs/mail";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "./auth/auth.module";
import { CalendarModule } from "./calendar/calendar.module";
import { FamilyModule } from "./family/family.module";
import { HealthController } from "./health/health.controller";
import { mailTransport } from "./mail.config";
import { ChildMailModule } from "./mails/mail.module";
import { MessageModule } from "./messages/message.module";
import { PrismaModule } from "./prisma/prisma.module";

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    MailModule.forRoot({
      isGlobal: true,
      transport: mailTransport(),
      from: process.env.MAIL_FROM ?? "Harmony <no-reply@harmony.local>",
    }),
    PrismaModule,
    AuthModule,
    FamilyModule,
    CalendarModule,
    MessageModule,
    ChildMailModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
