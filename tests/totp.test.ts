import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, hotp, newTotpSecret, otpauthUri, verifyTotp } from "../src/web/totp.js";
import { RateLimiter } from "../src/web/ratelimit.js";

// Secret de référence des RFC 4226 / 6238 : "12345678901234567890".
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("TOTP", () => {
  it("base32 aller-retour et secret de 160 bits", () => {
    expect(RFC_SECRET).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(RFC_SECRET).toString()).toBe("12345678901234567890");
    expect(base32Decode(newTotpSecret())).toHaveLength(20);
  });

  it("respecte les vecteurs de la RFC 4226", () => {
    expect(["755224", "287082", "359152", "969429"]).toEqual([0, 1, 2, 3].map((c) => hotp(RFC_SECRET, c)));
  });

  it("respecte la RFC 6238 (T = 59 s → 287082 sur 6 chiffres)", () => {
    expect(verifyTotp(RFC_SECRET, "287082", 59_000)).toBe(1);
  });

  it("tolère un pas de décalage, pas deux", () => {
    const t = 10 * 30_000;
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, 9), t)).toBe(9);
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, 11), t)).toBe(11);
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, 8), t)).toBeUndefined();
  });

  it("refuse un code déjà utilisé (anti-rejeu) et les formats invalides", () => {
    const t = 10 * 30_000;
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, 10), t, 10)).toBeUndefined();
    expect(verifyTotp(RFC_SECRET, "abcdef", t)).toBeUndefined();
    expect(verifyTotp(RFC_SECRET, "12345", t)).toBeUndefined();
  });

  it("construit une URI otpauth", () => {
    expect(otpauthUri("ABC", "timothe", "Revuo")).toBe("otpauth://totp/Revuo%3Atimothe?secret=ABC&issuer=Revuo&algorithm=SHA1&digits=6&period=30");
  });
});

describe("RateLimiter", () => {
  it("bloque au-delà de la limite puis repart après la fenêtre", () => {
    let t = 0;
    const l = new RateLimiter(2, 1000, () => t);
    expect([l.take("a"), l.take("a"), l.take("a"), l.take("b")]).toEqual([true, true, false, true]);
    t = 1000;
    expect(l.take("a")).toBe(true);
  });

  it("borne le nombre de clés sans oublier une clé bloquée", () => {
    let t = 0;
    const l = new RateLimiter(1, 60_000, () => t, 3);
    expect([l.take("x"), l.take("x")]).toEqual([true, false]); // x bloquée
    l.take("a");
    l.take("b");
    expect(l.size).toBe(3);
    expect(l.take("c")).toBe(true); // a (sous la limite) est libérée, pas x
    expect(l.size).toBe(3);
    expect(l.take("x")).toBe(false);
    for (const k of ["b", "c"]) l.take(k); // b et c bloquées à leur tour
    expect(l.take("d")).toBe(false); // plus aucune place libérable
    t = 60_000;
    expect(l.take("d")).toBe(true); // purge des fenêtres expirées
    expect(l.size).toBe(1);
  });
});
