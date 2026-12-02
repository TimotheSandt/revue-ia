import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const PREFIX = "v1";

/** Chiffrement AES-256-GCM. Format : v1:iv:tag:données (base64). */
export function encrypt(plain: string, masterKeyB64: string): string {
  const key = Buffer.from(masterKeyB64, "base64");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64"), tag.toString("base64"), data.toString("base64")].join(":");
}

export function decrypt(payload: string, masterKeyB64: string): string {
  const [version, iv, tag, data] = payload.split(":");
  if (version !== PREFIX || !iv || !tag || !data) throw new Error("Format de secret invalide");
  const key = Buffer.from(masterKeyB64, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}
