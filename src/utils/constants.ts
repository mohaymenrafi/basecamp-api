import bcrypt from "bcrypt";

export const USER_REF_SELECT = "username fullname avatar";
export const MEMBER_REF_SELECT = `${USER_REF_SELECT} email`;

export const SAFE_USER_SELECT =
  "-password -emailVerificationToken -emailVerificationExpiry -forgotPasswordToken -forgotPasswordExpiry";
