import { Router } from "express";
import { registerUser } from "../controllers/auth.controller.ts";

const router = Router();

router.route("/register").post(registerUser);

export default router;
