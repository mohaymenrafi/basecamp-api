import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ApiError } from "../utils/api-error.ts";
import { env } from "../env.ts";

const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  // The response already started streaming, so we can't send JSON anymore.
  // Express's default handler will close the connection.
  if (res.headersSent) {
    return next(err);
  }

  let error: ApiError;

  if (err instanceof ApiError) {
    error = err;
  } else if (err?.code === 11000) {
    error = new ApiError(
      409,
      "A record with the provided unique value already exists",
      err.stack,
    );
  } else if (err instanceof mongoose.Error.CastError) {
    error = new ApiError(400, `Invalid ${err.path}`, err.stack);
  } else if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((item) => item.message);
    error = new ApiError(400, "Validation failed", err.stack, errors);
  } else if (err?.type === "entity.parse.failed") {
    error = new ApiError(400, "Malformed JSON in request body", err.stack);
  } else if (err?.type === "entity.too.large") {
    error = new ApiError(413, "Request body is too large", err.stack);
  } else {
    // body-parser and other http-errors style errors carry their own status.
    const status = Number(err?.status ?? err?.statusCode);
    const isClientError = status >= 400 && status < 500;

    error = isClientError
      ? new ApiError(status, err.message, err.stack)
      : new ApiError(500, err?.message || "Internal server error", err?.stack);
  }

  if (error.statusCode >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);

    // Unknown errors can carry DB or library details. Only messages we
    // wrote ourselves (thrown as ApiError) are safe to show in production.
    if (env.NODE_ENV === "production" && !(err instanceof ApiError)) {
      error.message = "Internal server error";
    }
  }

  return res.status(error.statusCode).json({
    statusCode: error.statusCode,
    success: error.success,
    code: error.code,
    message: error.message,
    errors: error.errors,
    data: error.data,
  });
};

export { errorHandler };
