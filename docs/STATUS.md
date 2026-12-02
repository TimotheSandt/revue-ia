# État prouvé

Dernière mise à jour : 2026-12-02.

## Réalisé
- Méthode de travail (PR #1 fusionnée) : CLAUDE.md, docs/, CI, `.coderabbit.yaml`.
- M1, lot « scaffold serveur » (branche `feat/scaffold-serveur`) :

| ID | Preuve |
|---|---|
| SRV-01 | `src/server.ts` `buildServer`, `src/config/env.ts` `loadEnv` ; `tests/webhook.test.ts` (healthz), `tests/env.test.ts` |
| SRV-03 | `src/db/index.ts` `openDb` (migrations transactionnelles, WAL) ; testé via `tests/webhook.test.ts` |
| SEC-01 | `src/config/crypto.ts` `encrypt`/`decrypt`, `src/db/index.ts` `SecretStore` ; `tests/crypto.test.ts`, `SecretStore` dans `tests/webhook.test.ts` (base ne contient pas le clair) |
| GH-02 | `src/github/signature.ts` `verifySignature`, route `POST /webhooks/github` ; 5 cas testés (valide, mauvaise signature, absente, 503 non configuré) |

### Lot « app GitHub » (branche `feat/app-github`)
| ID | Preuve |
|---|---|
| GH-01 | `src/github/manifest.ts` `buildManifest`, `registerSetupRoutes` (`/setup`, `/setup/callback`, jeton `SETUP_TOKEN`, état à usage unique) ; `tests/setup.test.ts` (permissions minimales, refus sans jeton, enregistrement chiffré des secrets, rejeu refusé) |
| GH-03 | `src/github/app.ts` `createAppJwt` (RS256 vérifié par test), `GitHubClient` (cache du jeton d'installation, renouvellement), `InstallationApi` ; `tests/github-app.test.ts` |
| LICENSE | MIT, choisie par l'utilisateur |

### Lot « fournisseurs » (branche `feat/providers`)
| ID | Preuve |
|---|---|
| PRV-01 | `src/providers/types.ts` `Provider`, `src/providers/fallback.ts` `completeWithFallback`, `src/providers/index.ts` `buildProviders` (ordre `PROVIDER_ORDER`) ; `tests/providers.test.ts` (repli, tous en échec, liste vide, ordre) |
| PRV-02 | `src/providers/anthropic-api.ts` ; test : en-têtes, corps, coût calculé, coût null sans tarifs, erreur HTTP typée |
| PRV-03 | `src/providers/claude-subscription.ts` (Agent SDK, `tools: []`, `maxTurns: 1`, env minimal) ; test avec faux `query` : jeton transmis, aucun secret du serveur dans l'env, échecs gérés |

## Commandes vérifiées (Node 24.20, npm 11.19)
`npm run typecheck`, `npm run lint`, `npm test` (28 tests verts), `npm run build` : tous sans erreur le 2026-12-02.
`npm run dev` et le démarrage réel du serveur : non vérifiés (voir GAPS.md).

## Fonctionnalités
Voir [FEATURES.md](FEATURES.md).
