import { CurrentUser, Public } from "@nestjs/authentication";
import { Body, Controller, Get, HttpCode, Post } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { bodyOf } from "../common/body-of";
import { ZodPipe } from "../common/zod.pipe";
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
  constructor(private readonly auth: AuthService) {}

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

  @Post("logout")
  @HttpCode(204)
  async logout() {
    await this.auth.logout();
  }
}
