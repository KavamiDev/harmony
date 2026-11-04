import { AuthenticationModule } from "@nestjs/authentication";
import { Module } from "@nestjs/common";
import { AccountService } from "./account.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { LoginCodeMailer } from "./login-code.mailer";
import { PrismaSessionStore } from "./prisma-session.store";
import { SessionUserProvider } from "./session-user.provider";

@Module({
  imports: [
    AuthenticationModule.forRoot({
      session: {
        absoluteTtl: "30d",
        cookie: { secure: process.env.NODE_ENV === "production", sameSite: "lax" },
        trustedOrigins: [process.env.WEB_URL ?? "http://localhost:3000"],
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AccountService,
    AuthService,
    LoginCodeMailer,
    PrismaSessionStore,
    SessionUserProvider,
  ],
})
export class AuthModule {}
