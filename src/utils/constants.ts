import bcrypt from "bcrypt";

export const USER_REF_SELECT = "username fullname avatar";

export const SAFE_USER_SELECT =
  "-password -emailVerificationToken -emailVerificationExpiry -forgotPasswordToken -forgotPasswordExpiry";
