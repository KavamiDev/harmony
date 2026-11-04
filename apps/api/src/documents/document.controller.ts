import { CurrentUser } from "@nestjs/authentication";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-user.provider";
import { bodyOf } from "../common/body-of";
import { ZodPipe } from "../common/zod.pipe";
import { MemberService } from "../family/member.service";
import {
  type ConfirmUploadDto,
  confirmUploadSchema,
  type DocumentFilterDto,
  documentFilterSchema,
  type UpdateDocumentDto,
  type UploadRequestDto,
  updateDocumentSchema,
  uploadRequestSchema,
} from "./document.schemas";
import { DocumentService } from "./document.service";

const id = new ParseUUIDPipe();

@Controller("documents")
export class DocumentController {
  constructor(
    private readonly members: MemberService,
    private readonly documents: DocumentService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(documentFilterSchema)) filter: DocumentFilterDto,
  ) {
    return this.documents.list(await this.members.context(user.id), filter);
  }

  /** Step 1: a signed URL to send the file to, valid 10 minutes. */
  @Post("uploads")
  @ApiBody(bodyOf(uploadRequestSchema))
  async requestUpload(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(uploadRequestSchema)) body: UploadRequestDto,
  ) {
    return this.documents.requestUpload(await this.members.context(user.id), body);
  }

  /** Step 2: once the file is in the bucket. */
  @Post()
  @ApiBody(bodyOf(confirmUploadSchema))
  async confirmUpload(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(confirmUploadSchema)) body: ConfirmUploadDto,
  ) {
    return this.documents.confirmUpload(await this.members.context(user.id), body);
  }

  /** A signed URL to download from, valid 5 minutes. */
  @Get(":id/download")
  async download(@CurrentUser() user: AuthUser, @Param("id", id) documentId: string) {
    return this.documents.downloadUrl(await this.members.context(user.id), documentId);
  }

  @Patch(":id")
  @ApiBody(bodyOf(updateDocumentSchema))
  async update(
    @CurrentUser() user: AuthUser,
    @Param("id", id) documentId: string,
    @Body(new ZodPipe(updateDocumentSchema)) body: UpdateDocumentDto,
  ) {
    return this.documents.update(await this.members.context(user.id), documentId, body);
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param("id", id) documentId: string) {
    await this.documents.remove(await this.members.context(user.id), documentId);
  }
}
