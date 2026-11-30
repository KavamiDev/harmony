# Web (Next.js 16, App Router)

Next.js 16 diffère de tes données d'entraînement : lis `AGENTS.md` et le guide concerné dans
`node_modules/next/dist/docs/` avant d'utiliser une API de Next que tu n'as pas déjà vue dans ce dossier.

## Règles

- Tout appel réseau passe par `src/lib/api.ts` (`api<T>(path)`, `send(method, path, body)`). Pas de `fetch`
  direct dans un composant. Temps réel : `EventSource("/api/…/stream")`, comme dans la page messages.
- Les pages de l'espace parent s'enveloppent dans `AppShell` (session, famille, bannière d'abonnement) :
  `<AppShell>{(data) => <Contenu data={data} />}</AppShell>`.
- Les formes renvoyées par l'API sont typées dans `src/lib/types.ts`, alignées sur les `toX` des services.
- Dates, garde, libellés de changement, limites de fichiers : depuis `@harmony/domain`, jamais recopiés.
- Chaque action qui peut échouer affiche un message (`ErrorNote` de `components/ui.tsx`). Jamais de
  `catch {}` vide sur une action de l'utilisateur.
- Composants partagés dans `src/components/` ; `ui.tsx` pour les petites briques (Field, ErrorNote…).
- Couleurs des parents : `SIDE_STYLE` (TodayCard). Une case ou un libellé lié à un parent s'en sert.
- Accessibilité : `button` pour une action, `Link` pour une navigation, `aria-label` sur chaque contrôle
  sans libellé visible.
- Les chemins (`/app/mails`, `/app/messages`, `/app/calendrier`, `/app/reglages`) ne changent pas : les
  mails de notification pointent dessus.
- Une fonction de rendu qui dépasse la complexité autorisée se découpe en petites fonctions nommées
  (exemple : `dayLabel` et `dayClass` dans la page calendrier).
