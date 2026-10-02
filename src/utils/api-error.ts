export type FieldError = { field: string; message: string };
class ApiError extends Error {
  statusCode: number;
  errors: (string | FieldError)[] = [];
  data: null;
  success: boolean;

  constructor(
    statusCode: number,
    message = "Something went wrong.",
    stack = "",
    errors: (string | FieldError)[] = [],
  ) {
    super(message);
    this.statusCode = statusCode;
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
