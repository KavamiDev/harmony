import { randomUUID } from "node:crypto";
import { acceptAttachment } from "@harmony/domain";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { isDuplicate } from "../common/prisma-errors";
import { authorize, authorizeCreate } from "../family/ability";
import type { MemberContext } from "../family/member.service";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import type {
  ConfirmUploadDto,
  DocumentFilterDto,
  UpdateDocumentDto,
  UploadRequestDto,
} from "./document.schemas";

const shown = {
  id: true,
  name: true,
  size: true,
  mime: true,
  category: true,
  mailId: true,
  createdAt: true,
} as const;

/**
 * Shared documents. A parent's upload goes in two steps: the API signs an upload URL,
 * the browser sends the file to the bucket, then the API records what really arrived.
 */
@Injectable()
export class DocumentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async requestUpload(member: MemberContext, file: UploadRequestDto) {
    authorizeCreate(member.ability, "Document");
    const objectKey = `${uploadPrefix(member)}${randomUUID()}`;
    return { objectKey, url: await this.storage.uploadUrl(objectKey, file.mime) };
  }

  async confirmUpload(member: MemberContext, dto: ConfirmUploadDto) {
    authorizeCreate(member.ability, "Document");
    if (!dto.objectKey.startsWith(uploadPrefix(member))) throw new ForbiddenException();
    const stored = await this.storage.head(dto.objectKey);
    if (!stored) throw new BadRequestException("Fichier introuvable : l'envoi n'a pas abouti.");
    // The browser announced a size and a type; the bucket says what really came.
    if (!acceptAttachment({ mime: stored.mime, filename: dto.name, size: stored.size }).ok) {
      await this.storage.remove(dto.objectKey);
      throw new BadRequestException("PDF, image, Word, Excel ou texte, 10 Mo au plus.");
    }
    try {
      return await this.prisma.document.create({
        data: {
          familyId: member.familyId,
          objectKey: dto.objectKey,
          name: dto.name,
          category: dto.category,
          size: stored.size,
          mime: stored.mime,
          createdBy: member.userId,
        },
        select: shown,
      });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException("Document déjà enregistré.");
      throw error;
    }
  }

  list(member: MemberContext, filter: DocumentFilterDto) {
    return this.prisma.document.findMany({
      where: { familyId: member.familyId, category: filter.category },
      orderBy: { createdAt: "desc" },
      select: shown,
    });
  }

  async downloadUrl(member: MemberContext, id: string) {
    const document = authorize(member.ability, "read", "Document", await this.find(id));
    return { url: await this.storage.downloadUrl(document.objectKey, document.name) };
  }

  async update(member: MemberContext, id: string, dto: UpdateDocumentDto) {
    authorize(member.ability, "update", "Document", await this.find(id));
    return this.prisma.document.update({ where: { id }, data: dto, select: shown });
  }

  /** The row goes first: a leftover file is harmless, a row without its file is not. */
  async remove(member: MemberContext, id: string) {
    const document = authorize(member.ability, "delete", "Document", await this.find(id));
    await this.prisma.document.delete({ where: { id } });
    await this.storage.remove(document.objectKey);
  }

  private find(id: string) {
    return this.prisma.document.findUnique({ where: { id } });
  }
}

/** Parents' uploads live under their family; mail attachments use `<family>/mail/`. */
const uploadPrefix = (member: MemberContext) => `${member.familyId}/docs/`;
