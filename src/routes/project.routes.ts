import { Router } from "express";
import { validate } from "../middlewares/validator.middleware.ts";
import {
  createProjectSchema,
  getProjectParamSchema,
  updateProjectSchema,
} from "../validators/project.validator.ts";
import {
  createProject,
  deleteProject,
  getAProject,
  getProjects,
  updateProject,
} from "../controllers/project.controller.ts";
import { verifyJWT } from "../middlewares/auth.middleware.ts";

const router = Router();

router.route("/").get(verifyJWT, getProjects);
router
  .route("/")
  .post(verifyJWT, validate({ body: createProjectSchema }), createProject);

router
  .route("/:projectId")
  .get(verifyJWT, validate({ params: getProjectParamSchema }), getAProject);

router
  .route("/:projectId")
  .patch(
    verifyJWT,
    validate({ body: updateProjectSchema, params: getProjectParamSchema }),
    updateProject,
  );

router.delete(
  "/:projectId",
  verifyJWT,
  validate({ params: getProjectParamSchema }),
  deleteProject,
);

export default router;
