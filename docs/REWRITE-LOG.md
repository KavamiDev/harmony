# Journal de la réécriture

- Branche `monorepo`, worktree séparé : `main` reste utilisable pendant le portage.
- Logique pure déplacée sans réécriture dans `packages/domain` (97 tests repris).
- Une seule tâche `db:generate` : plusieurs `prisma generate` en parallèle cassaient les tests sous Turbo.
- `apps/mail-in` déplacé mais pas encore rebranché : il lui faut un package.json et l'appel à l'API.
