import { Injectable } from "@nestjs/common";
import { Mailer } from "@nestjs/mail";

@Injectable()
export class LoginCodeMailer {
  constructor(private readonly mailer: Mailer) {}

  async send(to: string, code: string) {
    await this.mailer.send({
      to,
      subject: "Votre code Harmony",
      text: `Votre code Harmony : ${code}\n\nIl est valable 10 minutes. Vous n'avez rien demandé ? Ignorez ce mail.`,
    });
  }
}
