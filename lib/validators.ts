import { z } from "zod";
import { HttpError } from "./api";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(10, "Password must be at least 10 characters").max(128);

export const registerSchema = z.object({ name: z.string().trim().min(2).max(50), email: emailSchema, password: passwordSchema });
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });

export const createBotSchema = z.object({
  name: z.string().trim().regex(/^[A-Za-z0-9][\w .-]{1,39}$/, "Name must be 2-40 characters (letters, numbers, space, . _ -)"),
  nodeId: z.string().min(1).max(40),
  runtime: z.enum(["NODEJS_18", "NODEJS_20", "NODEJS_22"]),
  memoryMb: z.number().int().min(128).max(16384),
});

export const startupFileSchema = z.string().trim().max(100).regex(/^(?!.*\.\.)(?!\/)[\w./-]+\.(js|mjs|cjs)$/, "Startup file must be a .js/.mjs/.cjs path");

export const botSettingsSchema = z.object({
  name: z.string().trim().regex(/^[A-Za-z0-9][\w .-]{1,39}$/).optional(),
  startupFile: startupFileSchema.optional(),
  env: z.string().max(100_000).optional(),
});

export const filePathSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^(?!.*\.\.)(?!\/)(?!.*\/\/)[A-Za-z0-9_.\-/ ]+$/, "Invalid file path")
  .refine((p) => !p.startsWith("node_modules/") && !p.startsWith(".git/"), "Reserved path");

export const nodeSchema = z.object({
  name: z.string().trim().min(2).max(40),
  location: z.string().trim().min(2).max(80),
  ipAddress: z.string().trim().ip(),
  totalCpu: z.number().int().min(1).max(512),
  totalRamMb: z.number().int().min(256).max(4_000_000),
  diskGb: z.number().int().min(1).max(1_000_000),
});

const RESERVED_ENV = new Set(["PATH", "HOME", "NODE_OPTIONS", "LD_PRELOAD", "LD_LIBRARY_PATH", "BOTNEST_ENTRY", "NODE_PATH", "NPM_CONFIG_CACHE"]);

export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) throw new HttpError(400, `Invalid environment line: "${line.slice(0, 30)}". Use KEY=value`);
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(k)) throw new HttpError(400, `Invalid variable name: ${k.slice(0, 30)}`);
    if (RESERVED_ENV.has(k.toUpperCase()) || k.toUpperCase().startsWith("BOTNEST_")) throw new HttpError(400, `${k} is reserved`);
    if (v.length > 4000 || v.includes("\0")) throw new HttpError(400, `Value of ${k} is invalid or too long`);
    out[k] = v;
  }
  if (Object.keys(out).length > 50) throw new HttpError(400, "Too many environment variables (max 50)");
  return out;
}

export const settingsSchema = z.object({
  maintenanceMode: z.boolean(),
  registrationsEnabled: z.boolean(),
  deploymentsEnabled: z.boolean(),
  hostingStatus: z.enum(["OPERATIONAL", "DEGRADED", "OUTAGE"]),
  statusMessage: z.string().max(200),
  defaultMaxBots: z.number().int().min(0).max(1000),
  defaultMaxMemoryMb: z.number().int().min(0).max(1_000_000),
});
