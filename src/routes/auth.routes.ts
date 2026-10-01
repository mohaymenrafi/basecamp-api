import { Router } from "express";
import { loginUser, registerUser } from "../controllers/auth.controller.ts";
import {
  userLoginValidator,
  userRegisterValidator,
} from "../validators/index.ts";
import { validate } from "../middlewares/validator.middleware.ts";

const router = Router();

router.route("/register").post(userRegisterValidator(), validate, registerUser);
router.route("/login").post(userLoginValidator(), validate, loginUser);

export default router;
