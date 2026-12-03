import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["./tests/setup/db.ts"],
    hookTimeout: 60_000,
    testTimeout: 15_000,
    clearMocks: true,
    env: {
      NODE_ENV: "test",
      MONGODB_URI: "mongodb://placeholder-not-used",
      ACCESS_TOKEN_SECRET: "test-access-secret-1234567890",
      ACCESS_TOKEN_EXPIRY: "15m",
      REFRESH_TOKEN_SECRET: "test-refresh-secret-1234567890",
      REFRESH_TOKEN_EXPIRY: "7d",
      MAILTRAP_SMTP_HOST: "localhost",
      MAILTRAP_SMTP_PORT: "2525",
      MAILTRAP_SMTP_USER: "test",
      MAILTRAP_SMTP_PASS: "test",
      FORGOT_PASS_REDIRECT_URL: "http://localhost:3000/reset-password",
      FRONTEND_URL: "http://localhost:3000",
      LOG_LEVEL: "silent",
      AUTH_RATE_LIMIT_MAX: "1000",
      REDIS_URL: "redis://localhost:6379",
    },
  },
});
