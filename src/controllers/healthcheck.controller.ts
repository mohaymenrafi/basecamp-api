import type { Request, Response } from "express";
import { ApiResponse } from "../utils/api-response.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { checkDB } from "../db/index.ts";
import { ApiError } from "../utils/api-error.ts";

const healthCheck = asyncHandler(async (req: Request, res: Response) => {
  try {
    await checkDB();
  } catch (err) {
    throw new ApiError(
      503,
      "Database unavailable",
      err instanceof Error ? err.stack : "",
    );
  }

  res
    .status(200)
    .json(new ApiResponse(200, { message: "Server is running!", db: "up" }));
});

export { healthCheck };
