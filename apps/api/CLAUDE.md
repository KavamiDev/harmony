# API (NestJS 12 + Prisma 7)

## Forme d'un module (copie `src/messages/`)

```
src/<ressource>/
  <ressource>.module.ts       contrôleurs et services ; importe FamilyModule si besoin du contexte membre
  <ressource>.controller.ts   HTTP seulement : route, ZodPipe, MemberService.context, appel du service
  <ressource>.service.ts      logique + Prisma. Renvoie des formes choisies (toX), jamais la ligne brute
  <ressource>.schemas.ts      schémas zod + types inférés (DTO)
test/<ressource>.e2e.test.ts  un `it` par règle, avec plusieurs familles pour prouver l'isolation
```

## Droits et état

- **Qui** peut agir : CASL dans `src/family/ability.ts`. `authorize(ability, action, type, record)` répond
  404 si l'enregistrement est d'une autre famille, 403 s'il est à soi mais interdit.
  `authorizeCreate` pour une création (lecture seule quand l'abonnement est expiré).
- Nouveau sujet CASL : ajoute-le à `SubjectType`, chaque sujet garde son `ForcedSubject<"Nom">`.
- **État** (déjà décidé, déjà utilisé) : vérifié par le service, de façon atomique
  (`updateMany … where: { status: "PENDING" }` puis `count`), 409 si perdu. Deux clics, un seul gagnant.
- Codes : 400 entrée invalide, 404 absent ou d'une autre famille, 403 interdit, 409 état incompatible.

## Règles

- Validation : `@Body(new ZodPipe(schema))`, `@Query(...)`, `@Param(...)`. Swagger : `@ApiBody(bodyOf(schema))`.
- Un contrôleur n'importe jamais `PrismaService` ni `generated/prisma` (dependency-cruiser), sauf `/health`.
- Notification à envoyer : `NotificationOutbox.queue(tx, …)` **dans la même transaction** que l'écriture,
  puis `flush()` après le commit. Jamais d'envoi de mail direct depuis un service métier.
- Import de services : `import { XService }`, jamais `import type` (l'injection NestJS a besoin de la
  valeur). Biome est réglé pour ne pas le réécrire ici.
- Fichiers : jamais à travers l'API. URL signée (R2/S3), puis on relit ce qui est vraiment arrivé.
- `/inbound` n'accepte que le Worker (`MAIL_IN_SECRET`, comparaison à temps constant).

## Base de données

- Modifier `prisma/schema.prisma`, puis `pnpm --filter @harmony/api db:migrate --name <nom>`, puis
  `pnpm --filter @harmony/api db:generate` (Prisma 7 ne régénère plus le client tout seul).
- Une migration commitée ne se modifie plus. Données à migrer : `--create-only`, puis édite le SQL nouveau.

## Tests

- e2e : `test/harness.ts` démarre la vraie app sur un vrai Postgres (Testcontainers) et S3Mock si
  `startApp({ storage: true })`. On ne mocke pas la base. Les mails sortants sont capturés dans le harness
  (`t.sent`, `t.notices`).
- Connexion dans un test : `await t.signIn("x@test.local")`. Rester sous 5 codes par minute et par adresse.
