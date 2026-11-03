# Journal de la réécriture

- Branche `monorepo`, worktree séparé : `main` reste utilisable pendant le portage.
- Logique pure déplacée sans réécriture dans `packages/domain` (97 tests repris).
- Une seule tâche `db:generate` : plusieurs `prisma generate` en parallèle cassaient les tests sous Turbo.
- `apps/mail-in` déplacé mais pas encore rebranché : il lui faut un package.json et l'appel à l'API.
- Connexion par code : logique pure dans `packages/domain/src/login-code.ts`, sessions de `@nestjs/authentication` stockées dans Postgres, mail via `@nestjs/mail`.
- Bug corrigé : `biome --write` transformait les imports de services en `import type`, ce qui cassait l'injection NestJS. Règle `useImportType` coupée dans `apps/api/src`. Le commit `ddaa0b5` contenait ce défaut.
- Fausses pistes écartées par la mesure : swc, Vite (oxc), `reflect-metadata`. Aucun de ces réglages n'a été gardé.
- Famille et invitation : `POST /families`, `GET /families/me`, `POST /families/me/invites`, `GET /invites/:token` (public), `POST /invites/:token/accept`. Mêmes règles que les fonctions SQL de la V1, reprises de `packages/domain`.
- Deux parents au plus, même en cas de course : l'invitation est réservée par un `updateMany … usedAt: null` et la contrainte unique (famille, côté) refuse un second côté B. Une collision sur l'adresse de l'enfant retire un nouveau suffixe (3 essais).
- `Invite` gagne `createdBy` et `usedBy` (migration `invite_author`) : l'aperçu doit nommer qui invite.
- Isolation sans CASL pour l'instant : chaque route dérive la famille de la session, aucun identifiant de famille ne vient du client. CASL arrivera avec les ressources adressées par id (rendez-vous, documents).
- Tests e2e : un harnais commun `test/harness.ts` (Postgres Testcontainers, code de connexion capturé). Les tests restent sous la limite de 5 codes par minute.
- Piège : `prisma migrate dev` (Prisma 7) ne régénère plus le client ; lancer `pnpm db:generate` après.
