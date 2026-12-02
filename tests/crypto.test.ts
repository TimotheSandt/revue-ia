import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "../src/config/crypto.js";

const key = randomBytes(32).toString("base64");

describe("crypto", () => {
  it("chiffre puis déchiffre", () => {
    const c = encrypt("secret", key);
    expect(c).not.toContain("secret");
    expect(decrypt(c, key)).toBe("secret");
  });
  it("produit un chiffré différent à chaque appel", () => {
    expect(encrypt("a", key)).not.toBe(encrypt("a", key));
  });
  it("refuse une mauvaise clé ou un chiffré altéré", () => {
    const c = encrypt("secret", key);
    expect(() => decrypt(c, randomBytes(32).toString("base64"))).toThrow();
    const parts = c.split(":");
    parts[3] = Buffer.from("x").toString("base64");
    expect(() => decrypt(parts.join(":"), key)).toThrow();
  });
});
