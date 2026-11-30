# Architecture

```
packages/domain   règles pures, testées              ← importé par api, web et mail-in
apps/api          NestJS : contrôleur → service → Prisma → Postgres ; R2 (S3) ; mails ; Stripe
apps/web          Next.js : pages → lib/api.ts → /api/* (réécriture, même origine) → apps/api
apps/mail-in      Cloudflare Email Worker : mail de l'enfant → R2 + /inbound de l'API
```

Le sens des dépendances ne s'inverse jamais : le domaine ne connaît personne ; les apps ne s'importent
pas entre elles, elles se parlent en HTTP.

## Règles et ce qui les fait respecter

| Règle                                                                     | Tenue par                                                       |
| ------------------------------------------------------------------------- | --------------------------------------------------------------- |
| TypeScript strict, pas de `any`, pas de `!`, pas de `@ts-ignore`          | tsconfig, Biome, hook `protect-files`                           |
| Le domaine n'importe aucune dépendance ni aucune app                      | dependency-cruiser `domain-is-pure`, `domain-knows-no-app`      |
| Les apps ne s'importent pas entre elles                                   | dependency-cruiser `apps-are-separate`                          |
| Le domaine s'importe par `@harmony/domain`, pas par ses fichiers internes | dependency-cruiser `domain-through-its-entry`                   |
| Un contrôleur n'accède pas à Prisma (sauf `/health`)                      | dependency-cruiser `controller-no-prisma`                       |
| Pas d'import circulaire                                                   | dependency-cruiser `no-circular`                                |
| Pas de code ni de dépendance inutilisés                                   | knip                                                            |
| Pas de `it.only` ni de `it.skip` oubliés                                  | Biome `noFocusedTests`, `noSkippedTests`                        |
| Fonctions lisibles (complexité cognitive ≤ 15)                            | Biome `noExcessiveCognitiveComplexity`                          |
| Isolation des familles (404 pour une autre famille)                       | `MemberService.context` + CASL + tests e2e à plusieurs familles |
| Notifications écrites dans la même transaction                            | convention (`NotificationOutbox`) + relecture                   |
| Migrations commitées immuables                                            | hook `protect-files`                                            |
| Rien n'est « terminé » en rouge                                           | hook `stop-gate`                                                |
| Rien n'arrive sur `main` en rouge                                         | CI + protection de branche                                      |
