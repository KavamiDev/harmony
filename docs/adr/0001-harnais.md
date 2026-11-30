# 0001. Harnais de développement avec l'IA

- Statut : Accepté
- Date : 2026-11-08

## Contexte

Harmony est développé en grande partie avec Claude Code. Sans garde-fous, l'agent invente des API,
contourne les types, modifie un test pour le faire passer, ou s'écarte de la structure existante. La
relecture humaine ligne à ligne ne tient pas le rythme d'un produit par mois.

## Options

1. **Consignes seules** (un long CLAUDE.md) : rien à installer, mais l'agent les survole et rien ne
   vérifie qu'elles sont suivies.
2. **Harnais automatique** : hooks Claude Code (vérification après chaque modification, fichiers protégés,
   porte de sortie qui exige le vert), règles d'architecture, code mort, CI. CLAUDE.md court par dossier
   pour la méthode.

## Décision

Option 2 : une règle sans vérification automatique finit par être oubliée. Le texte décrit la méthode, les
outils font respecter les règles.

## Conséquences

- Chaque modification de l'agent passe par Biome et TypeScript ; il ne peut pas s'arrêter en rouge.
- Le harnais est protégé contre l'agent : Kevin applique lui-même les changements de règles.
- Le hook Stop relance les tests des paquets touchés : de quelques secondes (domaine) à environ 2 minutes
  (e2e de l'API, Docker requis).
- Chaque erreur de l'agent devient une barrière (`/lesson`) : le harnais se renforce avec le temps.
