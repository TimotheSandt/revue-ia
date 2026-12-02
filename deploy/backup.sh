#!/usr/bin/env bash
# Sauvegarde cohérente de la base SQLite. À lancer depuis deploy/ (ex. cron quotidien).
# La base contient des secrets CHIFFRÉS : conservez MASTER_KEY séparément.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups
docker compose exec -T app node -e "
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
try { fs.unlinkSync('/data/backup.sqlite'); } catch {}
new DatabaseSync('/data/revue-ia.sqlite').exec(\"VACUUM INTO '/data/backup.sqlite'\");
"
out="backups/revuo-$(date +%Y%m%d-%H%M%S).sqlite"
docker compose cp app:/data/backup.sqlite "$out"
chmod 600 "$out"
# Garde les 14 dernières sauvegardes
ls -1t backups/revuo-*.sqlite | tail -n +15 | xargs -r rm --
echo "Sauvegarde : $out"
