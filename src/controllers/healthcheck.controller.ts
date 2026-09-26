import type { Request, Response } from "express";
import { ApiResponse } from "../utils/api-response.ts";
import { asyncHandler } from "../utils/async-handler.ts";

const healthCheck = asyncHandler((req: Request, res: Response) => {
  res.status(200).json(new ApiResponse(200, { message: "Server is running!" }));
});

export { healthCheck };
