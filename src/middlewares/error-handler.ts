import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ApiError } from "../utils/api-error.ts";

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let error = err;

  if (err?.code === 11000) {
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
  } else if (!(err instanceof ApiError)) {
    error = new ApiError(
      500,
      err.message || "Internal server error",
      err.stack,
    );
  }

  return res.status(error.statusCode).json({
    success: error.success,
    message: error.message,
    errors: error.errors,
    data: error.data,
  });
};

export { errorHandler };
