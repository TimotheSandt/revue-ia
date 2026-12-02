import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { loadEnv } from "../src/config/env.js";
import { openDb, SecretStore } from "../src/db/index.js";
import { buildManifest } from "../src/github/manifest.js";
import { buildServer } from "../src/server.js";

const masterKey = randomBytes(32).toString("base64");
const TOKEN = "setup-token-1234567890";
const env = loadEnv({ PUBLIC_URL: "https://revuo.example.com/", MASTER_KEY: masterKey, SETUP_TOKEN: TOKEN });

function make(fetchImpl?: typeof fetch) {
  const secrets = new SecretStore(openDb(":memory:"), masterKey);
  const app = buildServer({ env, secrets, onWebhook: () => {}, fetch: fetchImpl });
  return { app, secrets };
}

describe("manifeste", () => {
  it("demande des permissions minimales et les bons événements", () => {
    const m = buildManifest(env);
    expect(m.default_permissions).toEqual({ metadata: "read", contents: "read", pull_requests: "write", issues: "write" });
    expect(m.default_events).toEqual(["pull_request", "issue_comment", "pull_request_review_comment"]);
    expect(m.hook_attributes.url).toBe("https://revuo.example.com/webhooks/github");
    expect(m.public).toBe(false);
  });
});

describe("/setup", () => {
  it("est refusée sans le bon jeton", async () => {
    const { app } = make();
    expect((await app.inject({ url: "/setup" })).statusCode).toBe(401);
    expect((await app.inject({ url: "/setup?token=mauvais" })).statusCode).toBe(401);
  });

  it("est désactivée sans SETUP_TOKEN", async () => {
    const secrets = new SecretStore(openDb(":memory:"), masterKey);
    const app = buildServer({ env: loadEnv({ PUBLIC_URL: "https://x.example", MASTER_KEY: masterKey }), secrets, onWebhook: () => {} });
    expect((await app.inject({ url: "/setup?token=anything-anything-1" })).statusCode).toBe(404);
  });

  it("affiche le formulaire, puis enregistre les secrets au retour de GitHub", async () => {
    const f = vi.fn(async () =>
      new Response(JSON.stringify({ id: 42, slug: "revuo", pem: "PEM", webhook_secret: "whs", client_id: "cid", client_secret: "cs" }), { status: 201 }),
    );
    const { app, secrets } = make(f as unknown as typeof fetch);
    const page = await app.inject({ url: `/setup?token=${TOKEN}` });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain("https://github.com/settings/apps/new?state=");
    const state = /state=([\w-]+)/.exec(page.body)![1]!;

    const cb = await app.inject({ url: `/setup/callback?code=abc&state=${state}` });
    expect(cb.statusCode).toBe(302);
    expect(cb.headers.location).toBe("https://github.com/apps/revuo/installations/new");
    expect(secrets.get("github_app_id")).toBe("42");
    expect(secrets.get("github_webhook_secret")).toBe("whs");
    expect(secrets.get("github_app_pem")).toBe("PEM");

    // L'état est à usage unique et l'app ne peut plus être recréée.
    expect((await app.inject({ url: `/setup/callback?code=abc&state=${state}` })).statusCode).toBe(400);
    expect((await app.inject({ url: `/setup?token=${TOKEN}` })).statusCode).toBe(409);
  });

  it("rejette un callback avec un état inconnu", async () => {
    const { app } = make();
    expect((await app.inject({ url: "/setup/callback?code=abc&state=forge" })).statusCode).toBe(400);
  });
});
