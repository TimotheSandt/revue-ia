import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  PUBLIC_URL: z.string().url(),
  DATA_DIR: z.string().default("./data"),
  // 32 octets en base64 (openssl rand -base64 32)
  MASTER_KEY: z.string().refine((v) => Buffer.from(v, "base64").length === 32, {
    message: "MASTER_KEY doit être 32 octets en base64",
  }),
  APP_NAME: z.string().min(1).max(34).default("Revuo"),
  // Jeton protégeant la page /setup (création de l'app GitHub). Absent = page désactivée.
  SETUP_TOKEN: z.string().min(16).optional(),
  // Auteurs de PR autorisés (logins GitHub, séparés par des virgules)
  ALLOWED_AUTHORS: z
    .string()
    .default("")
    .transform((v) => v.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Configuration invalide : ${details}`);
  }
  return parsed.data;
}
