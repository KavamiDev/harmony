import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from "@nestjs/authentication";
import { Injectable } from "@nestjs/common";
import type { Prisma, Session } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";

const toRecord = (row: Session): SessionRecord => ({
  id: row.id,
  userId: row.userId,
  createdAt: row.createdAt,
  expiresAt: row.expiresAt,
  lastActiveAt: row.lastActiveAt,
  metadata: (row.metadata ?? undefined) as Record<string, unknown> | undefined,
});

/** Keeps sessions in Postgres so they survive a restart of the API. */
@Injectable()
export class PrismaSessionStore implements SessionStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string) {
    const row = await this.prisma.session.findUnique({ where: { id } });
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord) {
    const { id, userId, createdAt, expiresAt, lastActiveAt, metadata } = record;
    await this.prisma.session.create({
      data: {
        id,
        userId,
        createdAt,
        expiresAt,
        lastActiveAt,
        metadata: metadata as Prisma.InputJsonValue,
      },
    });
  }

  async touchSession(id: string, lastActiveAt: Date) {
    await this.prisma.session.updateMany({ where: { id }, data: { lastActiveAt } });
  }

  async deleteSession(id: string) {
    const { count } = await this.prisma.session.deleteMany({ where: { id } });
    return count > 0;
  }

  async listUserSessions(userId: string) {
    const rows = await this.prisma.session.findMany({ where: { userId } });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string) {
    await this.prisma.session.deleteMany({ where: { userId } });
  }
}
