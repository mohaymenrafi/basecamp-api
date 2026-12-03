import { Router } from "express";
import {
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
} from "../controllers/auth.controller.ts";

import { validate } from "../middlewares/validator.middleware.ts";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import {
  changePasswordSchema,
  emailVerificationTokenSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  resetPasswordTokenSchema,
} from "../validators/auth.validator.ts";
import {
  forgotPasswordLimiter,
  loginLimiter,
  registerLimiter,
  resendVerificationLimiter,
} from "../middlewares/rate-limit.ts";

const router = Router();

router
  .route("/register")
  .post(registerLimiter, validate({ body: registerSchema }), registerUser);
router
  .route("/login")
  .post(loginLimiter, validate({ body: loginSchema }), loginUser);
router.route("/logout").post(verifyJWT, logoutUser);
router.route("/logout-all").post(verifyJWT, logoutAllDevices);
router.route("/me").get(verifyJWT, getCurrentUser);
router
  .route("/change-password")
  .post(
    verifyJWT,
    validate({ body: changePasswordSchema }),
    changeUserPassword,
  );
router
  .route("/resend-email-verification")
  .post(
    resendVerificationLimiter,
    validate({ body: forgotPasswordSchema }),
    resendUserVerifyEmail,
  );
router
  .route("/verify-email/:verificationToken")
  .get(validate({ params: emailVerificationTokenSchema }), userVerifyEmail);
router.route("/refresh-token").post(refreshAccessToken);
router
  .route("/forgot-password")
  .post(
    forgotPasswordLimiter,
    validate({ body: forgotPasswordSchema }),
    forgotPassword,
  );
router
  .route("/reset-password/:resetToken")
  .post(
    validate({ params: resetPasswordTokenSchema, body: resetPasswordSchema }),
    resetPassword,
  );

export default router;
