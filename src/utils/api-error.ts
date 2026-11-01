import { ErrorCode } from "./error-code.ts";

export type FieldError = { field: string; message: string };

const defaultCodeFor = (status: number): ErrorCode => {
  if (status === 401) return ErrorCode.UNAUTHORIZED;
  if (status === 403) return ErrorCode.FORBIDDEN;
  if (status === 404) return ErrorCode.NOT_FOUND;
  if (status === 409) return ErrorCode.CONFLICT;
  if (status === 429) return ErrorCode.RATE_LIMITED;
  if (status >= 500) return ErrorCode.INTERNAL;
  return ErrorCode.VALIDATION_FAILED;
};
class ApiError extends Error {
  statusCode: number;
  code: ErrorCode;
  errors: (string | FieldError)[] = [];
  data: null;
  success: boolean;

  constructor(
    statusCode: number,
    message = "Something went wrong.",
    stack = "",
    errors: (string | FieldError)[] = [],
    code: ErrorCode = defaultCodeFor(statusCode),
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.message = message;
    this.errors = errors;
    this.data = null;
    this.success = false;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

export { ApiError };
