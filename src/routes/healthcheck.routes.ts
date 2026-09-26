import { Router } from "express";
import { healthCheck } from "../controllers/healthcheck.controller.ts";

const router = Router();

router.get("/", healthCheck);

export default router;
