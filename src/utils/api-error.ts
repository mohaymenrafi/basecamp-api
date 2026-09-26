class ApiError extends Error {
  statusCode: number;
  errors: string[];
  data: null;
  success: boolean;

  constructor(
    statusCode: number,
    message = "Something went wrong.",
    stack = "",
    errors: string[] = [],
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
