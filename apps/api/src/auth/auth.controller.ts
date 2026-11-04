import { CurrentUser, Public } from "@nestjs/authentication";
import { Body, Controller, Delete, Get, HttpCode, Post } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { bodyOf } from "../common/body-of";
import { ZodPipe } from "../common/zod.pipe";
import { AccountService } from "./account.service";
import {
  type RequestCodeDto,
  requestCodeSchema,
  type VerifyCodeDto,
  verifyCodeSchema,
} from "./auth.schemas";
import { AuthService } from "./auth.service";
import type { AuthUser } from "./session-user.provider";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly accounts: AccountService,
  ) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post("code")
  @HttpCode(204)
  @ApiBody(bodyOf(requestCodeSchema))
  requestCode(@Body(new ZodPipe(requestCodeSchema)) body: RequestCodeDto) {
    return this.auth.requestCode(body.email);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post("verify")
  @HttpCode(200)
  @ApiBody(bodyOf(verifyCodeSchema))
  verify(@Body(new ZodPipe(verifyCodeSchema)) body: VerifyCodeDto) {
    return this.auth.verifyCode(body.email, body.code);
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  /** For good: the account, and the family if no other parent is left. */
  @Delete("me")
  @HttpCode(204)
  async deleteAccount(@CurrentUser() user: AuthUser) {
    await this.accounts.delete(user.id);
  }

  @Post("logout")
  @HttpCode(204)
  async logout() {
    await this.auth.logout();
  }
}
