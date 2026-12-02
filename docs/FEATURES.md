# Checklist des fonctionnalités

Statut : Absent / Partiel / Fait. « Fait » exige une preuve (fichier, symbole, test ou commande, résultat) dans [STATUS.md](STATUS.md).

## M1 : serveur, app GitHub, Claude
| ID | Fonctionnalité | Statut |
|---|---|---|
| SRV-01 | Serveur Fastify, config validée, `/healthz` | Absent |
| SRV-02 | Docker Compose + Caddy HTTPS automatique | Absent |
| SRV-03 | SQLite + migrations | Absent |
| SEC-01 | Chiffrement des secrets au repos (AES-256-GCM) | Absent |
| GH-01 | Manifeste de création de l'app en un clic, permissions minimales | Absent |
| GH-02 | Réception webhooks avec vérification HMAC | Absent |
| GH-03 | Jetons d'installation et client API | Absent |
| REV-01 | Filtre auteur autorisé et branche cible | Absent |
| REV-02 | Contexte : diff, fichiers liés, structure, CLAUDE.md/README | Absent |
| REV-03 | Sortie IA structurée validée par schéma | Absent |
| REV-04 | Publication résumé + commentaires de ligne | Absent |
| REV-05 | Revue incrémentale à chaque push | Absent |
| REV-06 | Réponse aux mentions `@app` | Absent |
| PRV-01 | Interface Provider commune + repli | Absent |
| PRV-02 | Claude par clé API | Absent |
| PRV-03 | Claude par abonnement (jeton `setup-token`, Agent SDK) | Absent |
| DOC-01 | Doc d'installation du VPS vide au service en ligne | Absent |

## M2 : site de configuration
| ID | Fonctionnalité | Statut |
|---|---|---|
| WEB-01 | OAuth GitHub + liste de comptes autorisés | Absent |
| WEB-02 | Sessions sécurisées, CSRF, limitation de débit | Absent |
| WEB-03 | 2FA TOTP + codes de secours | Absent |
| WEB-04 | 2FA passkeys WebAuthn | Absent |
| WEB-05 | Gestion dépôts, auteurs, branches, langue, consignes | Absent |
| WEB-06 | Mode de revue par dépôt (simple/agent) et publication (commentaires/changements) | Absent |
| WEB-07 | Historique des revues | Absent |
| WEB-08 | Coûts et usage par fournisseur | Absent |
| WEB-09 | Clés fournisseurs : saisie, remplacement, jamais affichées | Absent |

## M3 : autres fournisseurs
| ID | Fonctionnalité | Statut |
|---|---|---|
| PRV-04 | Mistral | Absent |
| PRV-05 | Google Gemini (offre gratuite incluse) | Absent |
| PRV-06 | OpenRouter et API compatibles OpenAI | Absent |
| PRV-07 | Ollama / vLLM | Absent |
| DOC-02 | Doc tunnel Tailscale et Cloudflare Tunnel | Absent |
| PRV-08 | Ordre de repli configurable par dépôt | Absent |

## M4 : dépôts externes
| ID | Fonctionnalité | Statut |
|---|---|---|
| EXT-01 | Polling des PR (ETag, limites de débit) | Absent |
| EXT-02 | État des PR vues, revue sur nouveau commit | Absent |
| MAIL-01 | Envoi SMTP | Absent |
| MAIL-02 | Envoi API Resend | Absent |
| EXT-03 | Aucune publication sur GitHub pour ces dépôts | Absent |
