# Vision et périmètre

## Objectif
Un serveur auto-hébergé (VPS, Docker Compose, HTTPS via Caddy) qui relit les pull requests GitHub avec l'IA, pour tous les projets de l'utilisateur.

## Deux modes
1. **Dépôts de l'utilisateur** : GitHub App installée. Webhook sur PR ouverte ou mise à jour, vérification de l'auteur (liste autorisée), récupération du diff et du contexte, revue par IA, publication d'un résumé et de commentaires de ligne sous le nom de l'app. Réponse aux mentions `@nom-de-l-app`.
2. **Dépôts externes** : polling de l'API GitHub, revue envoyée par mail uniquement, rien publié sur GitHub.

## Site de configuration
Connexion GitHub OAuth réservée aux comptes autorisés, sessions sécurisées, CSRF, limitation de débit, 2FA (TOTP et passkeys). Gestion des dépôts, auteurs, branches cibles, langue, consignes, notifications, historique, coûts et usage par fournisseur.

## Fournisseurs d'IA
Interface commune, interchangeables par dépôt, avec ordre de repli : Claude (clé API ou abonnement), Mistral, Gemini, OpenRouter et API compatibles OpenAI, modèles locaux (Ollama, vLLM) via Tailscale ou Cloudflare Tunnel. Clés chiffrées au repos.

## Hors périmètre
GitLab, Bitbucket, correction automatique du code, multi-utilisateurs avec rôles (un seul propriétaire, plusieurs comptes autorisés possibles).

## Décisions
Voir [ARCHITECTURE.md](ARCHITECTURE.md).
