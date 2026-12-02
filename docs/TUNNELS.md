# Joindre un modèle local (Ollama, vLLM) depuis le VPS

Revuo tourne sur un VPS ; votre carte graphique est chez vous, derrière une box qui n'accepte aucune connexion entrante. Deux façons de relier les deux sans ouvrir de port sur la box :

| | Tailscale (recommandé) | Cloudflare Tunnel |
|---|---|---|
| Principe | Réseau privé chiffré (WireGuard) entre le VPS et votre machine | Votre machine ouvre une connexion sortante vers Cloudflare, qui publie un nom de domaine |
| Exposition | Rien sur Internet | Une URL publique, à protéger par Cloudflare Access |
| Prérequis | Compte Tailscale gratuit | Domaine géré par Cloudflare, compte gratuit |
| Variables Revuo | `OLLAMA_BASE_URL=http://100.x.y.z:11434/v1` | `OLLAMA_BASE_URL=https://ollama.example.com/v1` + `OLLAMA_EXTRA_HEADERS` |

Tout ce qui suit vaut aussi pour vLLM (port 8000 par défaut) avec `OPENAI_COMPAT_BASE_URL`, `OPENAI_COMPAT_MODEL`, `OPENAI_COMPAT_API_KEY` et `OPENAI_COMPAT_EXTRA_HEADERS`.

Les revues passent par Internet en clair seulement si vous le voulez : les deux options chiffrent le trajet. Elles transportent le code de vos PR : la machine qui fait tourner le modèle le voit.

## Préparer le modèle (machine locale)
1. Installez Ollama (ollama.com) et téléchargez un modèle adapté au code, par exemple `ollama pull qwen2.5-coder:14b` (choisissez une taille qui tient dans la mémoire de votre carte).
2. Allongez le contexte : une revue envoie le diff et les fichiers liés, souvent plus de 20 000 jetons. Sans réglage, Ollama tronque le prompt sans erreur.
   ```bash
   # Linux (service systemd)
   sudo systemctl edit ollama
   # ajouter :
   # [Service]
   # Environment="OLLAMA_CONTEXT_LENGTH=32768"
   # Environment="OLLAMA_HOST=0.0.0.0:11434"     # seulement pour Tailscale, voir plus bas
   sudo systemctl restart ollama
   ```
   Windows ou macOS : variables d'environnement utilisateur `OLLAMA_CONTEXT_LENGTH` et `OLLAMA_HOST`, puis redémarrer Ollama.
3. Vérifiez en local : `curl http://localhost:11434/v1/models` liste le modèle.

vLLM : lancez-le avec une clé, `vllm serve <modèle> --api-key <clé-longue> --max-model-len 32768`, et mettez la même clé dans `OPENAI_COMPAT_API_KEY`.

## Option A : Tailscale
1. **Sur la machine locale** : installez Tailscale (tailscale.com/download) et connectez-vous. Notez son adresse : `tailscale ip -4` (forme `100.x.y.z`).
2. **Sur le VPS** :
   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up            # ouvrez le lien affiché pour rattacher le VPS à votre compte
   tailscale ping 100.x.y.z     # doit répondre
   ```
3. **Ollama n'écoute que sur 127.0.0.1 par défaut** : `OLLAMA_HOST=0.0.0.0:11434` (étape 2 ci-dessus) le rend joignable par Tailscale. Ollama n'a pas d'authentification : bloquez le port 11434 sur tout sauf Tailscale avec le pare-feu de la machine locale, par exemple sous Linux :
   ```bash
   sudo ufw allow in on tailscale0 to any port 11434 proto tcp
   sudo ufw deny 11434/tcp
   ```
   Sous Windows : règle entrante du pare-feu limitée à la plage `100.64.0.0/10`.
4. **Limitez ce que le VPS peut joindre** (recommandé) : dans la console Tailscale, « Access controls », n'autorisez le VPS qu'à joindre le port 11434 de votre machine. Exemple de règle, avec les étiquettes `tag:revuo` (VPS) et `tag:gpu` (machine locale) déclarées dans `tagOwners` :
   ```json
   { "action": "accept", "src": ["tag:revuo"], "dst": ["tag:gpu:11434"] }
   ```
5. **Dans `deploy/.env` du VPS** :
   ```env
   OLLAMA_BASE_URL=http://100.x.y.z:11434/v1
   OLLAMA_MODEL=qwen2.5-coder:14b
   PROVIDER_ORDER=ollama,claude-api
   ```
   Utilisez l'adresse IP, pas le nom MagicDNS : le conteneur ne passe pas forcément par le résolveur de Tailscale. Le trafic du conteneur sort par le VPS, qui le route vers Tailscale : aucun réglage Docker n'est nécessaire.
6. `cd deploy && docker compose up -d`, puis vérifiez depuis le conteneur :
   ```bash
   docker compose exec app node -e "fetch(process.env.OLLAMA_BASE_URL + '/models').then(r => r.text()).then(console.log)"
   ```

## Option B : Cloudflare Tunnel
À choisir si vous ne voulez rien installer sur le VPS ou si votre domaine est déjà chez Cloudflare. Le modèle reçoit une URL publique : **protégez-la par Cloudflare Access**, sinon n'importe qui peut utiliser votre carte graphique.

1. **Sur la machine locale** : installez `cloudflared` (developers.cloudflare.com, « Downloads »). Dans le tableau de bord Cloudflare Zero Trust : « Networks » → « Tunnels » → « Create a tunnel » (type Cloudflared), nommez-le `revuo-ollama`, copiez la commande d'installation proposée et lancez-la (elle installe le service avec son jeton).
2. Dans le tunnel, « Public hostname » : sous-domaine `ollama`, domaine `example.com`, service `HTTP` → `localhost:11434`. Ici Ollama reste sur `127.0.0.1`, n'ajoutez pas `OLLAMA_HOST`.
   - Ollama refuse les requêtes dont l'en-tête `Host` n'est pas local : dans « Additional application settings » → « HTTP Settings », mettez « HTTP Host Header » à `localhost:11434`.
3. **Protéger l'URL** : « Access » → « Service auth » → « Service Tokens » → créez un jeton `revuo` et copiez l'identifiant et le secret (le secret n'est montré qu'une fois). Puis « Access » → « Applications » → « Add an application » (Self-hosted) sur `ollama.example.com`, avec une politique d'action **Service Auth** qui inclut ce jeton.
4. Vérifiez qu'une requête sans jeton est refusée et qu'avec il passe :
   ```bash
   curl -i https://ollama.example.com/v1/models                       # 403 ou page de connexion
   curl -H "CF-Access-Client-Id: <id>" -H "CF-Access-Client-Secret: <secret>" https://ollama.example.com/v1/models
   ```
5. **Dans `deploy/.env` du VPS** :
   ```env
   OLLAMA_BASE_URL=https://ollama.example.com/v1
   OLLAMA_MODEL=qwen2.5-coder:14b
   OLLAMA_EXTRA_HEADERS={"CF-Access-Client-Id":"<id>.access","CF-Access-Client-Secret":"<secret>"}
   PROVIDER_ORDER=ollama,claude-api
   ```
   `OLLAMA_EXTRA_HEADERS` est un objet JSON sur une ligne ; ces valeurs sont des secrets (fichier `.env` en `chmod 600`, jamais dans le dépôt).

## Repli quand la machine locale est éteinte
Une revue appelée pendant que votre machine dort échoue sur `ollama` (« injoignable », ou HTTP 502/530 avec Cloudflare) et passe au fournisseur suivant de l'ordre. Mettez donc toujours un fournisseur distant derrière (`PROVIDER_ORDER=ollama,claude-api`, ou par dépôt sur la page **Dépôts**). Le délai de revue `REVIEW_TIMEOUT_MS` (5 min par défaut) couvre aussi un modèle local lent : s'il est dépassé, la revue échoue sans repli.

## Dépannage
| Symptôme | Cause probable |
|---|---|
| `[ollama] injoignable : fetch failed` | Machine éteinte, Tailscale déconnecté (`tailscale status`), Ollama encore sur 127.0.0.1 (option A), ou pare-feu local |
| `HTTP 403` avec Cloudflare | Jeton de service absent, faux, ou non inclus dans la politique de l'application Access |
| `HTTP 530` ou `502` avec Cloudflare | Tunnel arrêté (`cloudflared` ne tourne plus) ou Ollama arrêté |
| `HTTP 404 … model … not found` | `OLLAMA_MODEL` ne correspond à aucun modèle de `ollama list` |
| Revue publiée mais hors sujet ou JSON refusé | Contexte trop court (prompt tronqué) ou modèle trop petit : augmentez `OLLAMA_CONTEXT_LENGTH`, essayez un modèle plus grand |
