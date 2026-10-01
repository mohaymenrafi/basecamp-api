import { User } from "../models/user.models.ts";
import { ApiError } from "../utils/api-error.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { type Request, type Response } from "express";
import { Types } from "mongoose";
import { emailVerificationMailgenContent, sendEmail } from "../utils/mail.ts";
import { ApiResponse } from "../utils/api-response.ts";
import crypto from "crypto";

const generateAccessAndRefreshToken = async (
  userId: Types.ObjectId,
): Promise<{ accessToken: string; refreshToken: string }> => {
  try {
    const user = await User.findById(userId);

    if (!user) {
      throw new ApiError(404, "User not found.");
    }

    const accessToken = user?.generateAccessToken();
    const refreshToken = user?.generateRefreshToken();

    user.refreshToken = refreshToken;

    await user?.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      "Something went wrong while generating accessToken or refreshToken.",
    );
  }
};

const registerUser = asyncHandler(async (req: Request, res: Response) => {
  // get those from
  const { email, username, password, role } = req.body;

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

  const { refreshToken, accessToken } = await generateAccessAndRefreshToken(
    user._id,
  );

  user.emailVerificationToken = hashedToken;
  user.emailVerificationExpiry = new Date(tokenExpiry);

  await user.save({ validateBeforeSave: false });

  const verificationUrl = `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unhashedToken}`;

  // send email
  await sendEmail({
    email: user.email,
    subject: "Verify your account",
    mailgenContent: emailVerificationMailgenContent(
      user.username,
      verificationUrl,
    ),
  });
  // prepare the user obj to send in response

  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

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
});

const loginUser = asyncHandler(async (req: Request, res: Response) => {
  const { email, password, username } = req.body;

  if (!username && !email) {
    throw new ApiError(400, "Username or email is required");
  }

  const user = await User.findOne({
    $or: [{ email }, { username }],
  });

  if (!user) {
    throw new ApiError(404, "User does not exist");
  }

  const isPasswordCorrect = await user.isPasswordCorrect(password);

  if (!isPasswordCorrect) {
    throw new ApiError(400, "User credentials are wrong");
  }

  const { refreshToken, accessToken } = await generateAccessAndRefreshToken(
    user._id,
  );

  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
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
});

const logoutUser = asyncHandler(async (req: Request, res: Response) => {
  await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: {
        refreshToken: "",
      },
    },
    {
      new: true,
    },
  );

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User logged out"));
});

const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "Current user fetched successfully"));
});

const changeUserPassword = asyncHandler(async (req: Request, res: Response) => {
  const { oldPassword, newPassword } = req.body;
  const user = await User.findById(req.user?._id);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const isCorrectPass = await user?.isPasswordCorrect(oldPassword);

  if (!isCorrectPass) {
    throw new ApiError(400, "Please provide correct password");
  }

  user.password = newPassword;
  await user?.save({ validateBeforeSave: false });
  return res.status(200).json(new ApiResponse(200, {}, "Password is updated"));
});

const userVerifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const verificationToken = req.params.verificationToken as string;

  if (!verificationToken) {
    throw new ApiError(400, "Email verification token is missing");
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");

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

  user.save({ validateBeforeSave: false });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        isEmailVerified: true,
      },
      "Email is verified",
    ),
  );
});

const resendUserVerifyEmail = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user;

    if (!user) {
      throw new ApiError(404, "User does not exist");
    }

    const isVerified = user.isEmailVerified;

    if (isVerified) {
      throw new ApiError(400, "User is already verified, can not verify again");
    }

    const { unhashedToken, hashedToken, tokenExpiry } =
      user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpiry = new Date(tokenExpiry);

    await user.save({ validateBeforeSave: false });

    const verificationUrl = `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unhashedToken}`;

    // send email
    await sendEmail({
      email: user.email,
      subject: "Verify your account",
      mailgenContent: emailVerificationMailgenContent(
        user.username,
        verificationUrl,
      ),
    });

    return res
      .status(200)
      .json(
        new ApiResponse(200, {}, "Verification email is send successfully"),
      );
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
};
