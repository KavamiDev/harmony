# Domaine (règles pures)

- Aucune I/O : pas de base, pas de réseau, pas de `process.env`. Le temps entre en paramètre
  (`now: number`), comme dans `inviteStatus`. Seule exception : `crypto` (Web Crypto, partout disponible).
- Aucune dépendance npm (vérifié par dependency-cruiser).
- Chaque fichier `x.ts` a son `x.test.ts`. Cas limites obligatoires : vide, maximum, maximum + 1, et pour
  les dates les changements d'heure et les fins de mois.
- Exporté depuis `src/index.ts`. Utilisé par l'API, le web et le Worker : un changement ici les touche tous.
- Après une modification : `pnpm --filter @harmony/domain build` (le hook le fait), sinon les apps voient
  l'ancienne version.
