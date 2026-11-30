# mail-in (Cloudflare Email Worker)

- `src/handle.ts` : la logique, pure et testée (`handleMail`), avec un magasin injecté.
- `src/store.ts` : le seul endroit qui parle à l'extérieur (binding R2 `DOCUMENTS`, routes `/inbound`
  de l'API avec `MAIL_IN_SECRET`). Aucune clé de stockage dans le code.
- `src/index.ts` : le point d'entrée Cloudflare, aussi mince que possible.
- Idempotent : un mail livré deux fois (même Message-ID) ne se double pas. Si l'API ne répond pas, le Worker
  échoue franchement et Cloudflare réessaie : ne jamais avaler l'erreur.
- Logs : `console.log` est le mécanisme de log de Workers (autorisé ici seulement). Ne logue que l'issue,
  jamais le contenu d'un mail ni une adresse complète de l'expéditeur.
- Pas d'API Node (`fs`, `process`, `Buffer`) : runtime Workers.
