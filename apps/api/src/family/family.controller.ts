import { CurrentUser, Public } from "@nestjs/authentication";
import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-user.provider";
import { bodyOf } from "../common/body-of";
import { ZodPipe } from "../common/zod.pipe";
import {
  type AcceptInviteDto,
  acceptInviteSchema,
  type CreateFamilyDto,
  createFamilySchema,
} from "./family.schemas";
import { FamilyService } from "./family.service";

@Controller("families")
export class FamilyController {
  constructor(private readonly families: FamilyService) {}

  @Post()
  @ApiBody(bodyOf(createFamilySchema))
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createFamilySchema)) body: CreateFamilyDto,
  ) {
    return this.families.create(user.id, body);
  }

  @Get("me")
  mine(@CurrentUser() user: AuthUser) {
    return this.families.mine(user.id);
  }

  @Post("me/invites")
  invite(@CurrentUser() user: AuthUser) {
    return this.families.invite(user.id);
  }
}

@Controller("invites")
export class InviteController {
  constructor(private readonly families: FamilyService) {}

  @Public()
  @Get(":token")
  preview(@Param("token") token: string) {
    return this.families.preview(token);
  }

  @Post(":token/accept")
  @HttpCode(200)
  @ApiBody(bodyOf(acceptInviteSchema))
  accept(
    @CurrentUser() user: AuthUser,
    @Param("token") token: string,
    @Body(new ZodPipe(acceptInviteSchema)) body: AcceptInviteDto,
  ) {
    return this.families.accept(user.id, token, body.displayName);
  }
}
