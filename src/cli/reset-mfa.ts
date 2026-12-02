/**
 * Récupération : efface le second facteur d'un compte et ferme ses sessions.
 * À la connexion suivante, le compte devra réinscrire une application TOTP.
 * Usage (conteneur) : docker compose exec app node dist/cli/reset-mfa.js <login>
 */
import { join } from "node:path";
import { loadEnv } from "../config/env.js";
import { openDb } from "../db/index.js";
import { MfaStore } from "../web/mfa-store.js";

const login = process.argv[2]?.trim().toLowerCase();
if (!login) {
  console.error("Usage : reset-mfa <login GitHub>");
  process.exit(2);
}
const env = loadEnv();
const db = openDb(join(env.DATA_DIR, "revuo.sqlite"));
const { factors, sessions } = new MfaStore(db, env.MASTER_KEY).resetAll(login);
if (factors === 0 && sessions === 0) {
  console.error(`Aucun facteur ni aucune session pour « ${login} » dans ${join(env.DATA_DIR, "revuo.sqlite")} : vérifiez le login.`);
  process.exit(1);
}
console.log(
  factors > 0
    ? `Second facteur effacé pour ${login} (${factors} élément(s)). ${sessions} session(s) fermée(s).`
    : `Aucun second facteur enregistré pour ${login}. ${sessions} session(s) fermée(s).`,
);
