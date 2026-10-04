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
import {
  addProjectMember,
  getAllProjectMembers,
} from "../controllers/project-member.controller.ts";
import { requireProjectRole } from "../middlewares/member.middleware.ts";
import { addProjectMemberSchema } from "../validators/project-member.validator.ts";
import { PROJECT_ROLE } from "../models/project-member.models.ts";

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

router.get(
  "/:projectId/members",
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
  "/:projectId/members",
  verifyJWT,
  validate({ body: addProjectMemberSchema }),
  requireProjectRole(PROJECT_ROLE.OWNER, PROJECT_ROLE.ADMIN),
  addProjectMember,
);

// router.put()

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
