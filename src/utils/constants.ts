import bcrypt from "bcrypt";

export const USER_REF_SELECT = "username fullname avatar";
export const MEMBER_REF_SELECT = `${USER_REF_SELECT} email`;

export const SAFE_USER_SELECT =
  "-password -emailVerificationToken -emailVerificationExpiry -forgotPasswordToken -forgotPasswordExpiry";

// Seeded demo accounts use this email domain. Their password is public, so the
// password endpoints refuse them: one visitor must not lock out the others.
export const DEMO_EMAIL_DOMAIN = "@seed.test";

export const isDemoEmail = (email: string) =>
  email.toLowerCase().endsWith(DEMO_EMAIL_DOMAIN);
