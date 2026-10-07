import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import { validate } from "../middlewares/validator.middleware.ts";
import { requireProjectRole } from "../middlewares/member.middleware.ts";
import { PROJECT_ROLE } from "../models/project-member.models.ts";
import {
  addProjectMember,
  deleteAMember,
  getAllProjectMembers,
  updateProjectMember,
} from "../controllers/project-member.controller.ts";
import { getProjectParamSchema } from "../validators/project.validator.ts";
import {
  addProjectMemberSchema,
  updateProjectMemberParamsSchema,
  updateProjectMemberSchema,
} from "../validators/project-member.validator.ts";

const router = Router({ mergeParams: true });

router.get(
  "/",
  verifyJWT,
  validate({ params: getProjectParamSchema }),
  requireProjectRole(
    PROJECT_ROLE.MEMBER,
    PROJECT_ROLE.OWNER,
    PROJECT_ROLE.ADMIN,
  ),
  getAllProjectMembers,
);

router.post(
  "/",
  verifyJWT,
  validate({ body: addProjectMemberSchema, params: getProjectParamSchema }),
  requireProjectRole(PROJECT_ROLE.OWNER, PROJECT_ROLE.ADMIN),
  addProjectMember,
);

router.put(
  "/:userId",
  verifyJWT,
  validate({
    params: updateProjectMemberParamsSchema,
    body: updateProjectMemberSchema,
  }),
  requireProjectRole(PROJECT_ROLE.OWNER, PROJECT_ROLE.ADMIN),
  updateProjectMember,
);

router.delete(
  "/:userId",
  verifyJWT,
  validate({ params: updateProjectMemberParamsSchema }),
  requireProjectRole(PROJECT_ROLE.OWNER, PROJECT_ROLE.ADMIN),
  deleteAMember,
);

export default router;
