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
import type {
  AddProjectMemberInput,
  UpdateProjectMemberInput,
  UpdateProjectMemberParam,
} from "../validators/project-member.validator.ts";
import { User } from "../models/user.models.ts";
import { USER_REF_SELECT } from "../utils/constants.ts";
import { Task } from "../models/tasks.models.ts";
import mongoose from "mongoose";

const getAllProjectMembers = asyncHandler(
  async (req: TypedRequest<{}, GetAProjectParam>, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const projectId = req.params.projectId;

    const members = await ProjectMember.find({ projectId }).populate(
      "user",
      USER_REF_SELECT,
    );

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

    const member = await User.findOne({ email });

    if (!member) {
      throw new ApiError(404, "This email is not registered as a user");
    }

    const isAMember = await ProjectMember.findOne({
      userId: member._id,
      projectId,
    });

    if (isAMember) {
      throw new ApiError(409, "User is already a member in this workspace");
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

const updateProjectMember = asyncHandler(
  async (
    req: TypedRequest<UpdateProjectMemberInput, UpdateProjectMemberParam>,
    res: Response,
  ) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const { role } = req.body;
    const { projectId, userId } = req.params;
    const updatingUser = await ProjectMember.findOne({
      userId,
      projectId,
    });

    if (!updatingUser) {
      throw new ApiError(404, "Member not found in this project");
    }
    if (updatingUser.role === PROJECT_ROLE.OWNER) {
      throw new ApiError(403, "You can not update the owner");
    }
    if (userId === String(req.user._id)) {
      throw new ApiError(403, "You can not update your own role");
    }

    updatingUser.role = role;
    await updatingUser.save();
    return res
      .status(200)
      .json(new ApiResponse(200, {}, "Member role has been updated"));
  },
);

const deleteAMember = asyncHandler(
  async (req: TypedRequest<{}, UpdateProjectMemberParam>, res) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const { projectId, userId } = req.params;
    const deletingMember = await ProjectMember.findOne({
      userId,
      projectId,
    });

    if (!deletingMember) {
      throw new ApiError(404, "Member not found in this project");
    }

    if (deletingMember.role === PROJECT_ROLE.OWNER) {
      throw new ApiError(403, "You can not delete the owner");
    }

    if (userId === String(req.user._id)) {
      throw new ApiError(403, "You can't remove yourself from this project");
    }

    await mongoose.connection.transaction(async (session) => {
      await Task.updateMany(
        {
          projectId,
          assignedTo: userId,
        },
        {
          $set: { assignedTo: null },
        },
        { session },
      );
      await ProjectMember.deleteOne({ projectId, userId }, { session });
    });

    return res
      .status(200)
      .json(new ApiResponse(200, {}, "Project member deleted successfully"));
  },
);
export {
  getAllProjectMembers,
  addProjectMember,
  updateProjectMember,
  deleteAMember,
};
