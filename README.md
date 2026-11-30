# Harmony

Month 01 (November 2026) of [12.log](https://kavamidev.github.io/12-log/): one paid product a month.

## Milestone commits

Only these appear on 12.log (the `commit-msg` hook checks them):

```
init(#01): <idea>        trailers: Name / For / Problem / Hypothesis / Scope / Price
progress: <what works>
cut: <what leaves V1>
ship: <it is live>            trailers: Demo / Video / Price: 5 EUR / Hours: 7
verdict: <numbers>            trailers: Visitors / Signups / Paying / Revenue: 15 EUR / Lesson
```

Trailers go in the last paragraph, one `Key: value` per line.

## Deploy

Hosting is chosen per project. With Cloudflare Pages: set the repo variable
`CLOUDFLARE_ACCOUNT_ID` and the secret `CLOUDFLARE_API_TOKEN`, and every push to `main`
deploys `public/` (or `$DEPLOY_DIR`, after `bun run build` if any). Without them,
`deploy.yml` stays idle. Put the live URL in the repo Website field so 12.log links to it.

## Develop

Monorepo (pnpm + Turborepo): `apps/api` (NestJS, Prisma, Postgres), `apps/web` (Next.js),
`apps/mail-in` (Cloudflare Email Worker), `packages/domain` (pure rules, shared and tested).

```bash
pnpm install
docker compose up -d                      # Postgres, Mailpit, S3 stand-in for R2, Redis
cp apps/api/.env.example apps/api/.env
pnpm --filter @harmony/api exec prisma migrate deploy
pnpm --filter @harmony/domain build
pnpm --filter @harmony/api dev            # http://localhost:4000 (Swagger on /docs)
pnpm --filter @harmony/web dev            # http://localhost:3000
pnpm test                                 # domain, Worker, API end-to-end (Docker needed)
pnpm typecheck && pnpm lint
```

- The web app reaches the API through its own `/api/*` rewrite: one origin, first-party cookie.
- Sign-in codes and notification mails land in Mailpit: http://localhost:58025.
- Files go from the browser straight to the bucket with signed URLs. In production the R2
  bucket needs a CORS rule allowing `PUT` and `GET` from the web app's origin.

### Child's mail (Cloudflare Email Worker)

`apps/mail-in/` receives every mail sent to `<first name>.<last name>@<domain>`, files the
accepted attachments in R2 and hands the rest to the API (`/inbound`, `MAIL_IN_SECRET`).

### Stripe

A Payment Link carries the family id; `POST /stripe/webhook` activates or extends the plan.
Locally: `stripe listen --forward-to localhost:4000/stripe/webhook`, then put the printed
secret in `STRIPE_WEBHOOK_SECRET`.

## Développer avec Claude Code

Le dépôt embarque un harnais qui force l'agent à produire du code juste et testé. Méthode et règles :
`CLAUDE.md` (racine et un par dossier). Détail du harnais : `docs/adr/0001-harnais.md`.

- `/feature <description>` : spec, plan, tests verrouillés, code, vérification, relecture, journal.
- `/review` : relecture du diff par un agent qui ne l'a pas écrit.
- `/lesson <erreur>` : transforme une erreur en barrière automatique.
- Verrou des tests : `.claude/tests.lock`, que toi seul retires (`rm .claude/tests.lock`).
- `pnpm check` : lint, types, architecture (`pnpm arch`), code mort (`pnpm knip`), tests.

Spec: `docs/SPEC.md` · Later: `docs/LATER.md`
