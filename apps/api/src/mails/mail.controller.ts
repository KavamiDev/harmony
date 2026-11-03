import { CurrentUser, Public } from "@nestjs/authentication";
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import type { AuthUser } from "../auth/session-user.provider";
import { bodyOf } from "../common/body-of";
import { type PageDto, pageSchema } from "../common/page";
import { ZodPipe } from "../common/zod.pipe";
import { MemberService } from "../family/member.service";
import { InboundGuard } from "./inbound.guard";
import {
  type InboundDocumentDto,
  type InboundMailDto,
  inboundDocumentSchema,
  inboundMailSchema,
} from "./mail.schemas";
import { MailService } from "./mail.service";

/** Called by the mail-in Worker only, never by a browser. */
@Public()
@SkipThrottle()
@UseGuards(InboundGuard)
@Controller("inbound")
export class InboundController {
  constructor(private readonly mails: MailService) {}

  @Get("children/:mailLocal")
  findChild(@Param("mailLocal") mailLocal: string) {
    return this.mails.findChild(mailLocal);
  }

  @Post("mails")
  @ApiBody(bodyOf(inboundMailSchema))
  receive(@Body(new ZodPipe(inboundMailSchema)) body: InboundMailDto) {
    return this.mails.receive(body);
  }

  @Post("documents")
  @ApiBody(bodyOf(inboundDocumentSchema))
  attach(@Body(new ZodPipe(inboundDocumentSchema)) body: InboundDocumentDto) {
    return this.mails.attach(body);
  }
}

@Controller("mails")
export class MailController {
  constructor(
    private readonly members: MemberService,
    private readonly mails: MailService,
  ) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query(new ZodPipe(pageSchema)) page: PageDto) {
    return this.mails.list(await this.members.context(user.id), page);
  }

  @Get(":id")
  async one(@CurrentUser() user: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.mails.one(await this.members.context(user.id), id);
  }
}
