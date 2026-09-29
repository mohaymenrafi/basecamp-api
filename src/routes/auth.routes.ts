import { Router } from "express";
import { registerUser } from "../controllers/auth.controller.ts";
import { userRegisterValidator } from "../validators/index.ts";
import { validate } from "../middlewares/validator.middleware.ts";

const router = Router();

router.route("/register").post(userRegisterValidator(), validate, registerUser);

export default router;
