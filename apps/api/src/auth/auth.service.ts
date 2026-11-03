import { checkLoginCode, hashLoginCode, loginCodeExpiry, newLoginCode } from "@harmony/domain";
import { SignInService } from "@nestjs/authentication";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { LoginCodeMailer } from "./login-code.mailer";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: LoginCodeMailer,
    private readonly signIn: SignInService,
  ) {}

  /** Asking again replaces the previous code and resets the attempts. */
  async requestCode(email: string) {
    const code = newLoginCode();
    const data = {
      codeHash: await hashLoginCode(email, code),
      expiresAt: loginCodeExpiry(Date.now()),
      attempts: 0,
    };
    await this.prisma.loginCode.upsert({
      where: { email },
      create: { email, ...data },
      update: data,
    });
    await this.mailer.send(email, code);
  }

  async verifyCode(email: string, code: string) {
    const record = await this.prisma.loginCode.findUnique({ where: { email } });
    const result = await checkLoginCode(record, email, code, Date.now());
    if (result !== "ok") {
      await this.prisma.loginCode.updateMany({
        where: { email },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException("Code incorrect ou expiré.");
    }
    await this.prisma.loginCode.delete({ where: { email } });
    const user = await this.prisma.user.upsert({ where: { email }, create: { email }, update: {} });
    await this.signIn.signIn(user.id);
    return { id: user.id, email: user.email };
  }

  logout() {
    return this.signIn.signOut();
  }
}
