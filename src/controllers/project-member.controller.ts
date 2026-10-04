import type { Response } from "express";
import {
  PROJECT_ROLE,
  ProjectMember,
} from "../models/project-member.models.ts";
import type { TypedRequest } from "../types/request.ts";
import { ApiError } from "../utils/api-error.ts";
import { ApiResponse } from "../utils/api-response.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import type { GetAProjectParam } from "../validators/project.validator.ts";
import type { AddProjectMemberInput } from "../validators/project-member.validator.ts";
import { User } from "../models/user.models.ts";

const getAllProjectMembers = asyncHandler(
  async (req: TypedRequest<{}, GetAProjectParam>, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const projectId = req.params.projectId;

    const members = await ProjectMember.find({ projectId });

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { members },
          "Project members fetched successfully",
        ),
      );
  },
);

const addProjectMember = asyncHandler(
  async (
    req: TypedRequest<AddProjectMemberInput, GetAProjectParam>,
    res: Response,
  ) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const userId = req.user._id;
    const projectId = req.params.projectId;
    const { email, role } = req.body;

    //  check the role, is only Admin | Member
    if (role === PROJECT_ROLE.OWNER) {
      throw new ApiError(400, "Incorrect user role");
    }

    const member = await User.findOne({ email });

    if (!member) {
      throw new ApiError(400, "This email is not registered as a user");
    }

    const isAMember = await ProjectMember.findOne({
      userId: member._id,
      projectId,
    });

    if (isAMember) {
      throw new ApiError(400, "User is already a member in this workspace");
    }

    const newMember = await ProjectMember.create({
      projectId,
      userId: member._id,
      role,
    });

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          id: newMember._id,
        },
        "New member has been added",
      ),
    );
  },
);

const updateProjectMember = asyncHandler(async () => {});

export { getAllProjectMembers, addProjectMember };
