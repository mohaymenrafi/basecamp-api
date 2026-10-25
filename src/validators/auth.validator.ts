import * as z from "zod";

export const registerSchema = z.strictObject({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .pipe(z.email("Email is invalid")),
  username: z
    .string({
      error: "Username is required",
    })
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters"),

  password: z
    .string({ error: "Password is required" })
    .trim()
    .min(6, "Password must be at least 6 characters"),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z
  .object({
    email: z
      .string({ error: "Email is required" })
      .trim()
      .pipe(z.email("Email is invalid"))
      .optional(),
    username: z
      .string({
        error: "Username is required",
      })
      .trim()
      .toLowerCase()
      .min(3, "Username must be at least 3 characters")
      .optional(),
    password: z
      .string({ error: "Password is required" })
      .trim()
      .min(6, "Password must be at least 6 characters"),
  })
  .refine((data) => data.email || data.username, {
    message: "Email or username is required",
    path: ["email"],
  });

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.strictObject({
  oldPassword: z
    .string({ error: "Password is required" })
    .trim()
    .min(6, "Password must be at least 6 characters"),
  newPassword: z
    .string({ error: "Password is required" })
    .trim()
    .min(6, "Password must be at least 6 characters"),
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const emailVerificationTokenSchema = z.strictObject({
  verificationToken: z.string({ error: "Verification token is required" }),
});

export type EmailVerificationTokenInput = z.infer<
  typeof emailVerificationTokenSchema
>;

export const forgotPasswordSchema = z.strictObject({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .pipe(z.email("Email is invalid")),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordTokenSchema = z.strictObject({
  resetToken: z.string({ error: "Reset token is required" }),
});

export type ResetPasswordTokenInput = z.infer<typeof resetPasswordTokenSchema>;

export const resetPasswordSchema = z.strictObject({
  newPassword: z
    .string({ error: "New password is required" })
    .trim()
    .min(6, "New password must be at least 6 characters"),
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
