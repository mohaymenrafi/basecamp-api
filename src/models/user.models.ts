import mongoose, { Schema, type Model } from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { env } from "../env.ts";
import { sha256 } from "../utils/hash.ts";

export interface IUser {
  avatar: {
    url?: string;
    localPath?: string;
  };
  username: string;
  email: string;
  fullname?: string;
  password: string;
  isEmailVerified: boolean;
  forgotPasswordToken?: string;
  forgotPasswordExpiry?: Date;
  emailVerificationToken?: string;
  emailVerificationExpiry?: Date;
  role: "admin" | "user" | "moderator";
}

export interface IUserMethods {
  isPasswordCorrect(password: string): Promise<boolean>;
  generateAccessToken(sid: string): string;
  generateRefreshToken(sid: string): string;
  generateTemporaryToken(): {
    unhashedToken: string;
    hashedToken: string;
    tokenExpiry: number;
  };
}

type UserModel = Model<IUser, {}, IUserMethods>;

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    avatar: {
      type: new Schema(
        {
          url: String,
          localPath: String,
        },
        { _id: false },
      ),
      default: {
        url: `https://placehold.co/200x200`,
        localPath: "",
      },
    },
    username: {
      type: String,
      unique: true,
      required: [true, "Username is required"],
      lowercase: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["admin", "user", "moderator"],
      default: "user",
      required: true,
    },
    fullname: {
      type: String,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    forgotPasswordToken: {
      type: String,
    },
    forgotPasswordExpiry: {
      type: Date,
    },
    emailVerificationToken: {
      type: String,
    },
    emailVerificationExpiry: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.isPasswordCorrect = async function (password: string) {
  return await bcrypt.compare(password, this.password);
};

userSchema.methods.generateAccessToken = function (sid: string) {
  return jwt.sign(
    { _id: this._id, email: this.email, username: this.username, sid },
    env.ACCESS_TOKEN_SECRET,
    {
      expiresIn: env.ACCESS_TOKEN_EXPIRY as jwt.SignOptions["expiresIn"],
    },
  );
};

userSchema.methods.generateRefreshToken = function (sid: string) {
  return jwt.sign({ _id: this._id, sid }, env.REFRESH_TOKEN_SECRET, {
    expiresIn: env.REFRESH_TOKEN_EXPIRY as jwt.SignOptions["expiresIn"],
    jwtid: crypto.randomUUID(),
  });
};

userSchema.methods.generateTemporaryToken = function () {
  const unhashedToken = crypto.randomBytes(20).toString("hex");

  const hashedToken = sha256(unhashedToken);

  const tokenExpiry = Date.now() + 20 * 60 * 1000; // 20min

  return { unhashedToken, hashedToken, tokenExpiry };
};

export const User = mongoose.model<IUser, UserModel>("User", userSchema);
