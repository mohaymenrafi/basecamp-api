import { rateLimit } from "express-rate-limit";
import { env } from "../env.ts";
import { ApiError } from "../utils/api-error.ts";
import { ErrorCode } from "../utils/error-code.ts";

export function createAuthLimiter() {
  return rateLimit({
    windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
    limit: env.AUTH_RATE_LIMIT_MAX,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(
        new ApiError(
          429,
          "Too many attempts. Please try again later.",
          "",
          [],
          ErrorCode.RATE_LIMITED,
        ),
      );
    },
  });
}

export const loginLimiter = createAuthLimiter();
export const registerLimiter = createAuthLimiter();
export const forgotPasswordLimiter = createAuthLimiter();
export const resendVerificationLimiter = createAuthLimiter();
