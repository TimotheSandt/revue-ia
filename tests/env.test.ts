import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";

const base = { PUBLIC_URL: "https://revue.example.com", MASTER_KEY: randomBytes(32).toString("base64") };

describe("loadEnv", () => {
  it("applique les défauts et normalise les auteurs", () => {
    const env = loadEnv({ ...base, ALLOWED_AUTHORS: " Alice, bob ,," });
    expect(env.PORT).toBe(3000);
    expect(env.ALLOWED_AUTHORS).toEqual(["alice", "bob"]);
  });
  it("refuse une clé maître de mauvaise taille", () => {
    expect(() => loadEnv({ ...base, MASTER_KEY: "abc" })).toThrow(/MASTER_KEY/);
  });
  it("refuse une URL publique absente", () => {
    expect(() => loadEnv({ MASTER_KEY: base.MASTER_KEY })).toThrow(/PUBLIC_URL/);
  });
});
