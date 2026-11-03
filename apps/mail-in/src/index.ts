// Cloudflare Email Worker: Email Routing sends every mail for *@<domain> here.
import { handleMail } from "./handle";
import { apiStore, type Env } from "./store";

/** The parts of Cloudflare's ForwardableEmailMessage we use. */
interface IncomingEmail {
  readonly to: string;
  readonly from: string;
  readonly raw: ReadableStream<Uint8Array>;
  readonly rawSize: number;
  setReject(reason: string): void;
}

const MAX_RAW = 25 * 1024 * 1024;

export default {
  async email(message: IncomingEmail, env: Env) {
    if (message.rawSize > MAX_RAW) return message.setReject("Message trop volumineux");
    const raw = await new Response(message.raw).arrayBuffer();
    const result = await handleMail({
      raw,
      to: message.to,
      domain: env.MAIL_DOMAIN,
      store: apiStore(env),
    });
    if (result.status === "rejected") message.setReject("Adresse inconnue");
    console.log(JSON.stringify({ to: message.to, ...result })); // no content, only the outcome
  },
};
