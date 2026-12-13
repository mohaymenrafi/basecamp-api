import { User, type IUser, type IUserMethods } from "../models/user.models.ts";
import { ApiError } from "../utils/api-error.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { type Request, type Response } from "express";
import { Types, type HydratedDocument } from "mongoose";

import { ApiResponse } from "../utils/api-response.ts";

import jwt from "jsonwebtoken";
import type { TypedRequest } from "../types/request.ts";
import type {
  ChangePasswordInput,
  EmailVerificationTokenInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  ResetPasswordTokenInput,
} from "../validators/auth.validator.ts";
import { env } from "../env.ts";
import { sha256 } from "../utils/hash.ts";
import bcrypt from "bcrypt";
import { Session } from "../models/session.models.ts";
import { isDemoEmail, SAFE_USER_SELECT } from "../utils/constants.ts";
import { ErrorCode } from "../utils/error-code.ts";

import { getLogger } from "../utils/request-context.ts";
import { enqueueEmail } from "../queues/email.queue.ts";

const DUMMY_PASS_HASH = bcrypt.hashSync("dummy-pass", 10);

const tokenExpiryOf = (refreshToken: string): Date => {
  const { exp } = jwt.decode(refreshToken) as { exp: number };
  return new Date(exp * 1000);
};

const baseCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production",
  path: "/",
};

const cookieOptions = (token: string) => ({
  ...baseCookieOptions,
  maxAge: Math.max(tokenExpiryOf(token).getTime() - Date.now(), 0),
});

const clearCookieOptions = baseCookieOptions;

const createSession = async (
  user: HydratedDocument<IUser, IUserMethods>,
  req: Request,
): Promise<{ accessToken: string; refreshToken: string }> => {
  const sessionId = new Types.ObjectId();
  const sid = sessionId.toString();

  const accessToken = user.generateAccessToken(sid);
  const refreshToken = user.generateRefreshToken(sid);

  await Session.create({
    _id: sessionId,
    userId: user._id,
    refreshTokenHash: sha256(refreshToken),
    userAgent: req.get("user-agent"),
    ip: req.ip,
    expiresAt: tokenExpiryOf(refreshToken),
  });

  return { accessToken, refreshToken };
};

const registerUser = asyncHandler(
  async (req: TypedRequest<RegisterInput>, res: Response) => {
    const { email, password, username } = req.body;

    const existedUser = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existedUser) {
      throw new ApiError(
        409,
        "User with email or username already registered, please select a new one.",
      );
    }

    const user = await User.create({
      email,
      password,
      username,
    });

    const { hashedToken, unhashedToken, tokenExpiry } =
      user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpiry = new Date(tokenExpiry);

    await user.save({ validateBeforeSave: false });

    const verificationUrl = `${env.FRONTEND_URL}/verify-email/${unhashedToken}`;

    try {
      await enqueueEmail({
        template: "verifyEmail",
        to: user.email,
        vars: { username: user.username, url: verificationUrl },
      });
    } catch (err) {
      getLogger().error(
        { err },
        "Failed to send the email to verify the account",
      );
    }

    // prepare the user obj to send in response

    const createdUser = await User.findById(user._id).select(SAFE_USER_SELECT);

    if (!createdUser) {
      throw new ApiError(500, "Something went wrong while registering a user");
    }

    return res
      .status(201)
      .json(
        new ApiResponse(
          201,
          { user: createdUser },
          "User registered successfully.",
        ),
      );
  },
);

const loginUser = asyncHandler(
  async (req: TypedRequest<LoginInput>, res: Response) => {
    const { email, password, username } = req.body;

    if (!username && !email) {
      throw new ApiError(400, "Username or email is required");
    }

    const user = await User.findOne({
      $or: [email ? { email } : { username }],
    });

    const credentialError = new ApiError(401, "User credentials are wrong");

    if (!user) {
      await bcrypt.compare(password, DUMMY_PASS_HASH);
      throw credentialError;
    }

    const isPasswordCorrect = await user.isPasswordCorrect(password);

    if (!isPasswordCorrect) {
      throw credentialError;
    }

    if (!user.isEmailVerified) {
      throw new ApiError(
        403,
        "Please verify your email before logging in",
        "",
        [],
        ErrorCode.EMAIL_NOT_VERIFIED,
      );
    }

    const { refreshToken, accessToken } = await createSession(user, req);

    const loggedInUser = await User.findById(user._id).select(SAFE_USER_SELECT);

    return res
      .status(200)
      .cookie("accessToken", accessToken, cookieOptions(accessToken))
      .cookie("refreshToken", refreshToken, cookieOptions(refreshToken))
      .json(
        new ApiResponse(
          200,
          {
            user: loggedInUser,
            accessToken,
            refreshToken,
          },
          "user login successful",
        ),
      );
  },
);

const logoutUser = asyncHandler(async (req: Request, res: Response) => {
  await Session.deleteOne({ _id: req.sid, userId: req.user?._id });

  return res
    .status(200)
    .clearCookie("accessToken", clearCookieOptions)
    .clearCookie("refreshToken", clearCookieOptions)
    .json(new ApiResponse(200, {}, "User logged out"));
});

const logoutAllDevices = asyncHandler(async (req, res) => {
  await Session.deleteMany({
    userId: req.user?._id,
  });

  return res
    .status(200)
    .clearCookie("accessToken", clearCookieOptions)
    .clearCookie("refreshToken", clearCookieOptions)
    .json(new ApiResponse(200, {}, "User logged out from all devices"));
});

const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "Current user fetched successfully"));
});

const userVerifyEmail = asyncHandler(
  async (req: TypedRequest<{}, EmailVerificationTokenInput>, res: Response) => {
    const { verificationToken } = req.params;

    if (!verificationToken) {
      throw new ApiError(400, "Email verification token is missing");
    }

    const hashedToken = sha256(verificationToken);

    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpiry: { $gt: Date.now() },
    });

    if (!user) {
      throw new ApiError(400, "Token is invalid or expired");
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpiry = undefined;

    await user.save({ validateBeforeSave: false });

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          isEmailVerified: true,
        },
        "Email is verified",
      ),
    );
  },
);

const resendUserVerifyEmail = asyncHandler(
  async (req: TypedRequest<ForgotPasswordInput>, res: Response) => {
    const { email } = req.body;
    const user = await User.findOne({ email });

    // Same 200 for an unknown email and an already verified one, so the
    // response does not reveal whether the account exists or its state.
    if (!user || user.isEmailVerified) {
      return res
        .status(200)
        .json(
          new ApiResponse(
            200,
            {},
            "If an account exists and isn't verified, a verification link has been sent",
          ),
        );
    }

    const { unhashedToken, hashedToken, tokenExpiry } =
      user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpiry = new Date(tokenExpiry);

    await user.save({ validateBeforeSave: false });

    const verificationUrl = `${env.FRONTEND_URL}/verify-email/${unhashedToken}`;

    try {
      await enqueueEmail({
        template: "verifyEmail",
        to: user.email,
        vars: { username: user.username, url: verificationUrl },
      });
    } catch (err) {
      getLogger().error(
        { err },
        "Failed to send the email to verify the account",
      );
    }
    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          {},
          "If an account exists and isn't verified, a verification link has been sent",
        ),
      );
  },
);

const refreshAccessToken = asyncHandler(async (req: Request, res: Response) => {
  // req.body is undefined when the request has no body (a logged-out browser
  // sends no cookie and no body), so read both with optional chaining.
  const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (!incomingToken) {
    throw new ApiError(401, "Unauthorized access");
  }

  let decoded;

  try {
    decoded = jwt.verify(incomingToken, env.REFRESH_TOKEN_SECRET) as {
      _id: string;
      sid: string;
    };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, "Refresh token is expired");
    }
    throw new ApiError(401, "Invalid refresh token");
  }

  //* backward support before implementing the multiple device support
  if (!decoded.sid) {
    throw new ApiError(401, "Invalid refresh token");
  }

  const user = await User.findById(decoded._id);

  if (!user) {
    throw new ApiError(401, "Invalid refresh token");
  }

  const newRefreshToken = user.generateRefreshToken(decoded.sid);
  const newAccessToken = user.generateAccessToken(decoded.sid);

  const session = await Session.findOneAndUpdate(
    {
      _id: decoded.sid,
      userId: user._id,
      refreshTokenHash: sha256(incomingToken),
    },
    {
      $set: {
        refreshTokenHash: sha256(newRefreshToken),
        lastUsedAt: new Date(),
        expiresAt: tokenExpiryOf(newRefreshToken),
      },
    },
  );

  if (!session) {
    await Session.deleteOne({
      _id: decoded.sid,
      userId: user._id,
    });

    throw new ApiError(
      401,
      "Refresh token is already used, please log in again",
    );
  }

  return res
    .status(200)
    .cookie("accessToken", newAccessToken, cookieOptions(newAccessToken))
    .cookie("refreshToken", newRefreshToken, cookieOptions(newRefreshToken))
    .json(
      new ApiResponse(
        200,
        {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        },
        "Access token refreshed",
      ),
    );
});

const changeUserPassword = asyncHandler(
  async (req: TypedRequest<ChangePasswordInput>, res: Response) => {
    const { oldPassword, newPassword } = req.body;
    const user = await User.findById(req.user?._id);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (isDemoEmail(user.email)) {
      throw new ApiError(
        403,
        "This is a shared demo account, so its password can't be changed.",
      );
    }

    const isCorrectPass = await user?.isPasswordCorrect(oldPassword);

    if (!isCorrectPass) {
      throw new ApiError(400, "Please provide correct password");
    }

    user.password = newPassword;
    await user?.save({ validateBeforeSave: false });
    await Session.deleteMany({
      userId: user._id,
      _id: { $ne: req.sid },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, {}, "Password is updated"));
  },
);

const forgotPassword = asyncHandler(
  async (req: TypedRequest<ForgotPasswordInput>, res: Response) => {
    const { email } = req.body;

    const user = await User.findOne({ email });

    // A demo account never gets a reset token, so its public password stays.
    if (!user || isDemoEmail(user.email)) {
      return res
        .status(200)
        .json(
          new ApiResponse(
            200,
            {},
            "If an account exists for that email, a reset link has been sent",
          ),
        );
    }

    const { unhashedToken, hashedToken, tokenExpiry } =
      user.generateTemporaryToken();

    user.forgotPasswordToken = hashedToken;
    user.forgotPasswordExpiry = new Date(tokenExpiry);

    await user.save({ validateBeforeSave: false });

    const verificationUrl = `${env.FORGOT_PASS_REDIRECT_URL}/${unhashedToken}`;
    try {
      await enqueueEmail({
        template: "forgotPassword",
        to: user.email,
        vars: { username: user.username, url: verificationUrl },
      });
    } catch (err) {
      getLogger().error({ err }, "Failed to send the email to reset password");
    }

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          {},
          "If an account exists for that email, a reset link has been sent",
        ),
      );
  },
);

const resetPassword = asyncHandler(
  async (
    req: TypedRequest<ResetPasswordInput, ResetPasswordTokenInput>,
    res: Response,
  ) => {
    const { resetToken } = req.params;
    const { newPassword } = req.body;
    if (!resetToken) {
      throw new ApiError(400, "Reset token is missing");
    }

    const user = await User.findOne({
      forgotPasswordToken: sha256(resetToken),
      forgotPasswordExpiry: { $gt: new Date() },
    });

    if (!user) {
      throw new ApiError(404, "Token is expired or invalid");
    }

    user.password = newPassword;
    user.forgotPasswordExpiry = undefined;
    user.forgotPasswordToken = undefined;

    await user.save({ validateBeforeSave: false });
    // Whoever had the old password may still be logged in somewhere,
    // so a reset ends every session of this user.
    await Session.deleteMany({ userId: user._id });
    return res
      .status(200)
      .json(new ApiResponse(200, {}, "Password reset successful"));
  },
);

export {
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  changeUserPassword,
  userVerifyEmail,
  resendUserVerifyEmail,
  refreshAccessToken,
  forgotPassword,
  resetPassword,
  logoutAllDevices,
};
