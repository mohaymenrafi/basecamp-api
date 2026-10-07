import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import { validate } from "../middlewares/validator.middleware.ts";
import {
  createTaskParams,
  createTaskSchema,
  deleteMultipleTaskSchema,
  updateTaskParams,
  updateTaskSchema,
} from "../validators/task.validator.ts";
import { requireProjectRole } from "../middlewares/member.middleware.ts";
import { PROJECT_ROLE } from "../models/project-member.models.ts";
import {
  createTask,
  deleteMultipleTasks,
  deleteTask,
  getATask,
  getTasks,
  updateTask,
} from "../controllers/task.controller.ts";

import subtasksRouter from "../routes/subtask.routes.ts";

const router = Router({ mergeParams: true });

router.use(verifyJWT);

router
  .route("/")
  .get(
    validate({ params: createTaskParams }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    getTasks,
  )
  .post(
    validate({ body: createTaskSchema, params: createTaskParams }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    createTask,
  )
  .delete(
    validate({ body: deleteMultipleTaskSchema, params: createTaskParams }),
    requireProjectRole(PROJECT_ROLE.ADMIN, PROJECT_ROLE.OWNER),
    deleteMultipleTasks,
  );

router
  .route("/:taskId")
  .get(
    verifyJWT,
    validate({ params: updateTaskParams }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    getATask,
  )
  .patch(
    validate({ body: updateTaskSchema, params: updateTaskParams }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    updateTask,
  )
  .delete(
    validate({ params: updateTaskParams }),
    requireProjectRole(PROJECT_ROLE.ADMIN, PROJECT_ROLE.OWNER),
    deleteTask,
  );

router.use("/:taskId/subtasks", subtasksRouter);

export default router;
