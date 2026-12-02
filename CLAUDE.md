# revue-ia

Service auto-hébergé de revue de code par IA pour GitHub (nom provisoire). Projet générique et open source.
Une GitHub App relit les PR des dépôts de l'utilisateur ; les dépôts externes sont surveillés par polling et la revue part par mail. Site de configuration protégé (OAuth GitHub + 2FA). Fournisseurs d'IA interchangeables avec repli.

## À lire d'abord
- [docs/VISION.md](docs/VISION.md), [docs/FEATURES.md](docs/FEATURES.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/JALONS.md](docs/JALONS.md)
- [docs/STATUS.md](docs/STATUS.md) (état prouvé), [docs/GAPS.md](docs/GAPS.md), [docs/QUESTIONS.md](docs/QUESTIONS.md)

## Stack
TypeScript, Node 24, Fastify, Octokit, SQLite, htmx (rendu serveur), Docker Compose + Caddy.

## Règles Git
- `main` : réservée à l'utilisateur, ne jamais la modifier. `dev` : intégration, jamais de commit direct.
- Une branche par jalon `milestone/<jalon>` ; branches courtes `feat/`, `fix/`, `chore/`, `docs/` fusionnées par PR dans la branche de jalon ; PR jalon → `dev` ; PR `dev` → `main` ouverte par l'utilisateur (merge commit, jamais squash).
- Commits petits : `type(ID): résumé`. `git mv` dans des commits séparés.
- Interdits : push forcé, `--no-verify`, réécriture d'historique partagé, secrets, gros binaires.

## Règles de travail
- Preuve avant case cochée : fichier + symbole + test ou commande + résultat, sinon « Partiel » ou « Absent ».
- Aucun stub qui prétend marcher : TODO dans GAPS.md. Ambiguïté : QUESTIONS.md puis demander.
- Aucune fonctionnalité supprimée sans accord. Documenter chaque ajout.
- Secrets : jamais dans le dépôt, jamais en clair dans l'UI ni les logs.
- Réponses en français.

## Définition de « terminé »
Typage et lint sans erreur, tests ajoutés et verts, docs et STATUS à jour, commande de démo fournie. Le non-vérifiable va dans GAPS.md.

## Commandes (à vérifier dès que le code existe, voir STATUS.md)
`npm ci` · `npm run dev` · `npm run build` · `npm test` · `npm run lint` · `npm run typecheck` · `docker compose -f deploy/docker-compose.yml up`

## Pièges
- Vérifier la signature HMAC des webhooks avant tout traitement.
- Le jeton d'abonnement Claude consomme le quota de l'abonnement : prévoir le repli sur clé API.
