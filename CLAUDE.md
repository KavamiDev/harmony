# Harmony

Web app pour parents séparés : une adresse mail pour l'enfant, un calendrier de garde, une messagerie et
des documents. Spec : `docs/SPEC.md`. Architecture : `docs/ARCHITECTURE.md`.
Décisions et pièges : `docs/LOG.md` (journal courant) et `docs/REWRITE-LOG.md` (historique du portage).
Lis-les avant de proposer une solution.

- `packages/domain` : règles pures (garde, dates, iCal, invitations, abonnement…), sans I/O, 130+ tests.
- `apps/api` : NestJS 12, Prisma 7 (Postgres), zod, CASL, sessions par code mail. Port 4000, Swagger `/docs`.
- `apps/web` : Next.js 16 (App Router), Tailwind 4. Parle à l'API via la réécriture `/api/*`.
- `apps/mail-in` : Cloudflare Email Worker. Reçoit les mails de l'enfant, range les pièces jointes dans R2,
  passe le reste à l'API (`/inbound`).

Chaque dossier a son CLAUDE.md : lis celui du dossier où tu travailles.

## Commandes

```bash
pnpm install && docker compose up -d       # Postgres, Mailpit (:58025), S3Mock, Redis
pnpm --filter @harmony/api exec prisma migrate deploy && pnpm --filter @harmony/domain build
pnpm --filter @harmony/api dev             # :4000
pnpm --filter @harmony/web dev             # :3000
pnpm check                                 # lint, types, architecture, code mort, tests (Docker requis)
pnpm --filter @harmony/domain test         # un seul paquet
pnpm format                                # formate et corrige ce qui est sûr
```

## Méthode de travail (non négociable)

1. **Comprendre avant d'écrire.** Lis la spec, le code voisin et le module de référence. Si la demande
   est ambiguë ou contredit la spec, pose la question au lieu de deviner.
2. **Plan d'abord** pour tout ce qui touche plus de 2 fichiers : fichiers et étapes, puis attends l'accord.
3. **Tests d'abord.** Les critères d'acceptation deviennent des tests qui échouent, puis le code les fait
   passer. Commande `/feature` pour le parcours complet.
4. **Petites étapes.** Un changement = une intention. Une refacto vue en passant va dans `docs/LATER.md`.
5. **Terminé = vert.** Un hook lance lint, types, architecture et tests avant que tu puisses t'arrêter.

## Règles de code

- Copie la forme existante : module `apps/api/src/messages/` (API), `apps/web/src/app/app/messages/page.tsx`
  (page), `packages/domain/src/invite.ts` + son test (règle pure). Ne réinvente pas une structure.
- Une règle métier n'existe qu'à un endroit : `packages/domain`, testée à côté.
- Toute donnée qui entre (body, query, params, webhook Stripe, `/inbound`, variable d'env) passe par zod
  ou une vérification explicite.
- **Isolation des familles** : aucun identifiant de famille ne vient du client. Tout part de
  `MemberService.context(user.id)`. Un enregistrement d'une autre famille répond 404.
- Pas de `any`, pas de `!` non-null, pas de `@ts-ignore`.
- Pas de nouvelle dépendance sans accord de Kevin : laquelle, pourquoi, et l'alternative sans dépendance.
- **N'invente pas d'API.** Next 16, NestJS 12, Prisma 7, zod 4, CASL 7 et `@nestjs/authentication` ont
  changé depuis tes données d'entraînement. Lis le type dans `node_modules` ou la doc embarquée
  (`apps/web/node_modules/next/dist/docs/`) avant d'utiliser une API dont tu n'es pas sûr.
- Erreurs gérées ou remontées, jamais avalées. Côté web, le parent voit un message.
- Textes visibles en français, vouvoiement. Commentaires : le _pourquoi_, pas le _quoi_.

## Interdits (bloqués par les hooks)

- Lire ou écrire `.env*` (secrets). Nouvelle variable : `.env.example` + prévenir Kevin.
- Modifier le harnais : `biome.json`, `.dependency-cruiser.cjs`, `knip.json`, `tsconfig.base.json`,
  `.claude/settings.json`, `.claude/hooks/`, `.githooks/`, `.github/workflows/`. Propose le diff à Kevin.
- Modifier une migration commitée, `prisma db push`, `migrate reset`.
- Modifier un test quand `.claude/tests.lock` existe.
- `--no-verify`, push forcé, `git reset --hard`.

## Quand tu te trompes

Chaque erreur corrigée doit devenir impossible à refaire : commande `/lesson`. La barrière la plus forte
gagne : type > règle Biome > règle d'architecture > test > ligne dans un CLAUDE.md.
