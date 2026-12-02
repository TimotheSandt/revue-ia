# Manques, TODO, non vérifié

- M1 restant : DOC-01 à valider sur un vrai VPS ; obtention réelle du certificat HTTPS par Caddy non testée ici (pas de domaine).
- `src/index.ts` (démarrage réel) et `npm run dev` jamais lancés avec un vrai `.env`.
- `node:sqlite` est encore marqué expérimental par Node : à surveiller (alternative : better-sqlite3).
- La CI n'a pas encore tourné sur ce code (première exécution sur la PR du lot).
- Protection de `main` : à poser par l'utilisateur (commande fournie).
- Conditions d'usage d'Anthropic pour un jeton d'abonnement en automatisation à vérifier avant PRV-03.
- Prix du VPS recommandé à confirmer le jour de la location.
- Licence non choisie : pas de fichier LICENSE tant que l'utilisateur n'a pas tranché.
- Le flux manifeste (`/setup`) et l'API GitHub n'ont été testés qu'avec un faux `fetch` : jamais contre github.com (à faire lors du premier déploiement).
- PR #2 (scaffold) non fusionnée au moment de ce lot : les branches suivantes sont empilées dessus.
- PRV-02/03 jamais appelés pour de vrai (pas de clé ni de jeton ici) : seuls des faux `fetch` et `query` sont testés. Le nom de modèle par défaut `claude-sonnet-5-5` et la forme exacte du message `result` du Agent SDK sont à confirmer au premier essai réel.
- Clés des fournisseurs lues dans l'environnement du serveur (M1) ; stockage chiffré en base et saisie via le site prévus en M2 (WEB-09).
- Pipeline jamais exécuté contre un vrai GitHub ni un vrai modèle : test de bout en bout à faire au premier déploiement (checklist dans la doc d'installation).
- Mention dans un fil de commentaire de ligne : la réponse est postée en commentaire de PR, pas dans le fil.
- Réglages de revue (mode, langue, consignes, branches) globaux via variables d'environnement en M1 ; par dépôt en M2 (WEB-05/06).
- Prompt de revue non évalué sur des PR réelles : qualité et ton à ajuster après les premiers essais.
- `deploy/backup.sh` non exécuté (nécessite `docker compose up`, donc un `.env` réel) ; restauration décrite mais jamais jouée.
- Prix et nom de gamme Hetzner à vérifier le jour de la location.
