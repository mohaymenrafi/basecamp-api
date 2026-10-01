import { Router } from "express";
import {
  changeUserPassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  resendUserVerifyEmail,
  userVerifyEmail,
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

export default router;
