import type { Response } from "express";
import mongoose from "mongoose";
import type { TypedRequest } from "../types/request.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import type {
  CreateProjectInput,
  GetAProjectParam,
  updateProjectInput,
} from "../validators/project.validator.ts";
import { Project } from "../models/project.models.ts";
import { ApiResponse } from "../utils/api-response.ts";
import { ApiError } from "../utils/api-error.ts";
import {
  PROJECT_ROLE,
  ProjectMember,
} from "../models/project-member.models.ts";
import { Task } from "../models/tasks.models.ts";
import { Subtask } from "../models/subtask.models.ts";
import { Notes } from "../models/notes.models.ts";
import { USER_REF_SELECT } from "../utils/constants.ts";

const createProject = asyncHandler(
  async (req: TypedRequest<CreateProjectInput>, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const { name, description = "" } = req.body;
    const createdBy = req.user._id;

    const isDuplicate = await Project.findOne({
      name,
      createdBy,
    });

    if (isDuplicate) {
      throw new ApiError(409, "You already have a project with this name");
    }

    const project = new Project({
      name,
      description,
      createdBy,
    });

    await mongoose.connection.transaction(async (session) => {
      await project.save({ session });

      await ProjectMember.create(
        [
          {
            projectId: project._id,
            userId: createdBy,
            role: PROJECT_ROLE.OWNER,
          },
        ],
        { session },
      );
    });

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          id: project._id,
          name: project.name,
        },
        "Project created successfully",
      ),
    );
  },
);

const getProjects = asyncHandler(async (req: TypedRequest, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, "Unauthorized request");
  }

  const userId = req.user._id;

  const projectIds = await ProjectMember.find({
    userId,
  }).distinct("projectId");

  const projects = await Project.find({
    _id: { $in: projectIds },
  }).populate("createdBy", USER_REF_SELECT);

  // const projects = await ProjectMember.aggregate([
  //   { $match: { userId } },
  //   {
  //     $lookup: {
  //       from: "projects",
  //       localField: "projectId",
  //       foreignField: "_id",
  //       as: "project",
  //     },
  //   },
  //   { $unwind: "$project" },
  //   { $replaceRoot: { newRoot: "$project" } },
  // ]);

  return res.status(200).json(
    new ApiResponse(200, {
      projects,
    }),
  );
});

const getAProject = asyncHandler(
  async (req: TypedRequest<{}, GetAProjectParam>, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const { projectId } = req.params;

    const project = await Project.findOne({
      _id: projectId,
    }).populate("createdBy", USER_REF_SELECT);
    if (!project) {
      throw new ApiError(404, "Project not found");
    }
    return res.status(200).json(new ApiResponse(200, { project }));
  },
);

const updateProject = asyncHandler(
  async (
    req: TypedRequest<updateProjectInput, GetAProjectParam>,
    res: Response,
  ) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const projectId = req.params.projectId;
    const { name: updatedName, description: updatedDescription } = req.body;

    const project = await Project.findOne({
      _id: projectId,
    });
    if (!project) {
      throw new ApiError(404, "Project not found");
    }

    // check if the updated name is available or not
    const isNameUnavailable = updatedName
      ? await Project.findOne({
          _id: { $ne: projectId },
          createdBy: req.user._id,
          name: updatedName,
        })
      : null;

    if (isNameUnavailable) {
      throw new ApiError(409, "You already have a project with this name");
    }

    if (updatedName !== undefined) {
      project.name = updatedName;
    }
    if (updatedDescription !== undefined) {
      project.description = updatedDescription;
    }

    await project.save();
    await project.populate("createdBy", USER_REF_SELECT);

    return res
      .status(200)
      .json(
        new ApiResponse(200, { data: project }, "Project updated successfully"),
      );
  },
);

const deleteProject = asyncHandler(
  async (req: TypedRequest<{}, GetAProjectParam>, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const { projectId } = req.params;

    await mongoose.connection.transaction(async (session) => {
      const { deletedCount } = await Project.deleteOne(
        { _id: projectId },
        { session },
      );

      if (deletedCount === 0) {
        throw new ApiError(404, "Project not found");
      }

      await Subtask.deleteMany(
        {
          projectId,
        },
        { session },
      );
      await Task.deleteMany(
        {
          projectId,
        },
        { session },
      );
      await Notes.deleteMany(
        {
          projectId,
        },
        { session },
      );

      await ProjectMember.deleteMany(
        {
          projectId,
        },
        { session },
      );
    });

    return res
      .status(200)
      .json(new ApiResponse(200, {}, "Deleted successfully"));
  },
);

export {
  createProject,
  getProjects,
  getAProject,
  updateProject,
  deleteProject,
};
