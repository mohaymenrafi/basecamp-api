import type { NextFunction, Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.ts";
import { ApiError } from "../utils/api-error.ts";
import jwt from "jsonwebtoken";
import { User } from "../models/user.models.ts";
import { env } from "../env.ts";
import { SAFE_USER_SELECT } from "../utils/constants.ts";
import { Session } from "../models/session.models.ts";

interface AccessTokenPayload extends jwt.JwtPayload {
  _id: string;
  email: string;
  username: string;
  sid: string;
}

function isAccessTokenPayload(
  decoded: string | jwt.JwtPayload,
): decoded is AccessTokenPayload {
  return (
    typeof decoded === "object" &&
    decoded !== null &&
    typeof decoded._id === "string"
  );
}

const verifyJWT = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");
    if (!token) {
      throw new ApiError(401, "Unauthorized request");
    }
    let decoded: string | jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, env.ACCESS_TOKEN_SECRET);
    } catch (err) {
      throw new ApiError(401, "Invalid access token");
    }

    if (!isAccessTokenPayload(decoded)) {
      throw new ApiError(401, "Invalid access token");
    }

    const sessionExists = await Session.exists({
      _id: decoded.sid,
      userId: decoded._id,
    });

    if (!sessionExists) {
      throw new ApiError(401, "Session expired");
    }

    const user = await User.findById(decoded._id).select(SAFE_USER_SELECT);

    if (!user) {
      throw new ApiError(401, "Invalid access token");
    }

    req.user = user;
    req.sid = decoded.sid;
    next();
  },
);
export { verifyJWT };
