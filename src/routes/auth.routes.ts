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
} from "../controllers/auth.controller.ts";
import {
  userLoginValidator,
  userRegisterValidator,
} from "../validators/index.ts";
import { validate } from "../middlewares/validator.middleware.ts";
import { verifyJWT } from "../middlewares/auth.middleware.ts";

const router = Router();

router.route("/register").post(userRegisterValidator(), validate, registerUser);
router.route("/login").post(userLoginValidator(), validate, loginUser);
router.route("/logout").post(verifyJWT, logoutUser);
router.route("/me").get(verifyJWT, getCurrentUser);
router.route("/change-password").post(verifyJWT, changeUserPassword);
router
  .route("/resend-email-verification")
  .post(verifyJWT, resendUserVerifyEmail);
router.route("/verify-email/:verificationToken").get(userVerifyEmail);
router.route("/refresh-token").post(refreshAccessToken);
router.route("/forgot-password").post(forgotPassword);
router.route("/reset-password/:resetToken").post(resetPassword);

export default router;
