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
import { requireProjectRole } from "../middlewares/member.middleware.ts";
import { PROJECT_ROLE } from "../models/project-member.models.ts";

const router = Router();

router.use(verifyJWT);

router
  .route("/")
  .get(getProjects)
  .post(validate({ body: createProjectSchema }), createProject);

router
  .route("/:projectId")
  .get(
    validate({ params: getProjectParamSchema }),
    requireProjectRole(
      PROJECT_ROLE.OWNER,
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
    ),
    getAProject,
  )
  .patch(
    validate({ body: updateProjectSchema, params: getProjectParamSchema }),
    requireProjectRole(PROJECT_ROLE.OWNER),
    updateProject,
  )
  .delete(
    validate({ params: getProjectParamSchema }),
    requireProjectRole(PROJECT_ROLE.OWNER),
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
