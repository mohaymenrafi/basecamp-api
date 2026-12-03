// This file runs before the logger exists (the logger reads LOG_LEVEL from
// here), so it uses console.error for its one startup message. Keep it.

import z from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]),
  PORT: z.coerce.number().int().positive().default(8000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  CORS_ORIGIN: z
    .string()
    .default("http://localhost:3000")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .refine((origins) => !origins.includes("*"), {
      message:
        "CORS_ORIGIN cannot be * because credentials are enabled. List explicit origins, comma-separated.",
    }),

  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),

  MONGODB_URI: z.string().min(1),

  ACCESS_TOKEN_SECRET: z.string().min(16),
  ACCESS_TOKEN_EXPIRY: z.string().min(1), // e.g. "15m"
  REFRESH_TOKEN_SECRET: z.string().min(16),
  REFRESH_TOKEN_EXPIRY: z.string().min(1), // e.g. "7d"

  MAILTRAP_SMTP_HOST: z.string().min(1),
  MAILTRAP_SMTP_PORT: z.coerce.number().int().positive(),
  MAILTRAP_SMTP_USER: z.string().min(1),
  MAILTRAP_SMTP_PASS: z.string().min(1),

  FORGOT_PASS_REDIRECT_URL: z.url(),

  FRONTEND_URL: z.url(),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables");
  for (const issue of parsed.error.issues) {
    console.error(`${issue.path.join(".")}: ${issue.message}`);
  }

  process.exit(1);
}

export const env = parsed.data;
