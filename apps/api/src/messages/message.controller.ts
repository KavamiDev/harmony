import { CurrentUser } from "@nestjs/authentication";
import { Body, Controller, Get, Post, Query, Sse } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { from, switchMap } from "rxjs";
import type { AuthUser } from "../auth/session-user.provider";
import { bodyOf } from "../common/body-of";
import { type PageDto, pageSchema } from "../common/page";
import { ZodPipe } from "../common/zod.pipe";
import { MemberService } from "../family/member.service";
import { type NewMessageDto, newMessageSchema } from "./message.schemas";
import { MessageService } from "./message.service";

@Controller("messages")
export class MessageController {
  constructor(
    private readonly members: MemberService,
    private readonly messages: MessageService,
  ) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query(new ZodPipe(pageSchema)) page: PageDto) {
    return this.messages.list(await this.members.context(user.id), page);
  }

  @Post()
  @ApiBody(bodyOf(newMessageSchema))
  async post(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(newMessageSchema)) body: NewMessageDto,
  ) {
    return this.messages.post(await this.members.context(user.id), body.body);
  }

  /** New messages as server-sent events, while the page is open. */
  @Sse("stream")
  stream(@CurrentUser() user: AuthUser) {
    return from(this.members.context(user.id)).pipe(
      switchMap((member) => this.messages.stream(member)),
    );
  }
}
