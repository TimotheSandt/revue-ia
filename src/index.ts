import { join } from "node:path";
import { loadEnv } from "./config/env.js";
import { openDb, SecretStore } from "./db/index.js";
import { buildServer } from "./server.js";

const env = loadEnv();
const db = openDb(join(env.DATA_DIR, "revue-ia.sqlite"));
const secrets = new SecretStore(db, env.MASTER_KEY);
const app = buildServer({
  env,
  secrets,
  onWebhook: (e) => {
    app.log.info({ event: e.event, deliveryId: e.deliveryId }, "webhook reçu");
  },
});

await app.listen({ port: env.PORT, host: "0.0.0.0" });
