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

import tasksRouter from "../routes/task.routes.ts";
import memberRouter from "../routes/member.routes.ts";
import notesRouter from "../routes/notes.routes.ts";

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

router.use("/:projectId/members", memberRouter);
router.use("/:projectId/tasks", tasksRouter);
router.use("/:projectId/notes", notesRouter);

export default router;

// {
//   "username":"test01",
//   "email":"test01@gmail.com",
//   "password":"111222"
// }
// {
//   "username":"test02",
//   "email":"test02@gmail.com",
//   "password":"111222"
// }
