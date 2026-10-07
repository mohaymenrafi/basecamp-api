import { Router } from "express";
import {
  getAllSubtasks,
  createSubtask,
  getASubtask,
  updateASubtask,
  deleteASubtask,
  deleteMultipleSubtask,
} from "../controllers/subtask.controller.ts";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import { validate } from "../middlewares/validator.middleware.ts";
import {
  createSubtaskSchema,
  deleteMultipleSubtaskSchema,
  subtaskParamsSchema,
  updateSubtaskParams,
  updateSubtaskSchema,
} from "../validators/subtask.validator.ts";
import { requireProjectRole } from "../middlewares/member.middleware.ts";
import { PROJECT_ROLE } from "../models/project-member.models.ts";

const router = Router({ mergeParams: true });
router.use(verifyJWT);
//todo: pagination for getall  routes

router
  .route("/")
  .get(
    validate({ params: subtaskParamsSchema }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    getAllSubtasks,
  )
  .post(
    validate({ params: subtaskParamsSchema, body: createSubtaskSchema }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    createSubtask,
  )
  .delete(
    validate({
      params: subtaskParamsSchema,
      body: deleteMultipleSubtaskSchema,
    }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    deleteMultipleSubtask,
  );

router
  .route("/:subtaskId")
  .get(
    validate({ params: updateSubtaskParams }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    getASubtask,
  )
  .patch(
    validate({ params: updateSubtaskParams, body: updateSubtaskSchema }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    updateASubtask,
  )
  .delete(
    validate({ params: updateSubtaskParams }),
    requireProjectRole(
      PROJECT_ROLE.ADMIN,
      PROJECT_ROLE.MEMBER,
      PROJECT_ROLE.OWNER,
    ),
    deleteASubtask,
  );

export default router;
