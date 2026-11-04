import { Injectable } from "@nestjs/common";
import { Mailer } from "@nestjs/mail";

export type NoticeMail = { subject: string; text: string; html: string };

@Injectable()
export class NotificationMailer {
  constructor(private readonly mailer: Mailer) {}

  /** The HTML comes from `buildEmail`, which escapes everything it quotes. */
  async send(to: string, mail: NoticeMail) {
    await this.mailer.send({ to, ...mail });
  }
}
