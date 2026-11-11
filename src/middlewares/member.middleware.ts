import {
  PROJECT_ROLE,
  ProjectMember,
} from "../models/project-member.models.ts";
import { ApiError } from "../utils/api-error.ts";
import { asyncHandler } from "../utils/async-handler.ts";

const requireProjectRole = (...roles: PROJECT_ROLE[]) =>
  asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const userId = req.user._id;
    const projectId = req.params.projectId;

    const member = await ProjectMember.findOne({
      projectId,
      userId,
      // role: { $in: roles }, because if we find by role it'll always throw 404
      // and member check will be dead code
    });

    if (!member) {
      throw new ApiError(404, "Project not found");
    }

    if (!roles.includes(member.role)) {
      throw new ApiError(
        403,
        "Forbidden: You don't have permission to do this",
      );
    }
    req.member = member;
    next();
  });

export { requireProjectRole };
