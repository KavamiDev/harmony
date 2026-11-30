# Journal : décisions et pièges

Une ligne par décision ou piège, la plus récente en bas. Les 15 dernières lignes sont lues au début de
chaque session Claude. Format : `- Décision : …` ou `- Piège : <cause>. Barrière : <laquelle>.`
L'historique détaillé du portage vers le monorepo est dans `REWRITE-LOG.md`.

## Pièges du portage (repris de REWRITE-LOG)

- Piège : `biome --write` transforme les imports de services NestJS en `import type`, ce qui casse l'injection. Barrière : `useImportType` coupé dans `apps/api` (biome.json).
- Piège : `prisma migrate dev` (Prisma 7) ne régénère plus le client. Barrière : `db:generate` après, et Turbo le lance avant typecheck et test.
- Piège : plusieurs `prisma generate` en parallèle cassent les tests sous Turbo. Barrière : une seule tâche `db:generate` (turbo.json).
- Piège : `moduleResolution: Node10` ignore le champ `exports` des paquets (types de CASL perdus). Barrière : API en `nodenext`.
- Piège : `node dist/main.js` ne lit pas `.env`. Barrière : `src/env.ts` importé en premier dans `main.ts`.
- Piège (CASL) : chaque sujet doit avoir son propre `ForcedSubject<"Nom">`, sinon les conditions sont typées `never`. Barrière : liste générée depuis `SubjectType`.
- Piège : MinIO n'a plus d'image publique. Barrière : `adobe/s3mock` en local et en test.
- Piège (V1) : `"\;"` vaut `";"` en JavaScript, les points-virgules iCal n'étaient pas échappés et le test vérifiait la même erreur. Barrière : test de `buildICS` sur la valeur attendue écrite à la main.

## Harnais (8 novembre 2026)

- Décision : harnais Claude Code installé (hooks, CLAUDE.md par dossier, reviewer, test-writer, `/feature`, `/lesson`), plus dependency-cruiser, knip, Biome strict et CI. Voir `docs/adr/0001-harnais.md`.
- Piège : Biome lintait le cache `.turbo/` (il ignorait le `.gitignore`), donc `pnpm lint` était rouge sans raison. Barrière : `vcs.useIgnoreFile` dans biome.json.
- Piège : Turbo filtre les variables d'environnement, Testcontainers pouvait perdre `DOCKER_HOST` (OrbStack). Barrière : `globalPassThroughEnv` dans turbo.json.
- Décision : les `!` non-null du domaine remplacés par du code sûr (`?.`, `??`, garde explicite) ; `noNonNullAssertion` passe en erreur.
- Décision : `NotificationController` passait directement par Prisma. Logique déplacée dans `NotificationSettings` ; règle d'archi `controller-no-prisma` (seule exception : `/health`).
- Décision : `noImplicitReturns` activé ; `NotificationSender.deliver` ne renvoie plus de valeur sur certains chemins seulement.
- Décision : la case du calendrier mensuel dépassait la complexité autorisée. Libellé et classes extraits (`dayLabel`, `dayClass`).
- Décision : `console.log` autorisé dans `apps/mail-in` uniquement (c'est le log de Cloudflare Workers).
