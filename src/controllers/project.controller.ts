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

    const session = await mongoose.startSession();
    const project = new Project({
      name,
      description,
      createdBy,
    });

    try {
      await session.withTransaction(async () => {
        await project.save({ session });

        await ProjectMember.create(
          [
            {
              projectId: project._id,
              userId: createdBy,
              role: PROJECT_ROLE.ADMIN,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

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

  const projects = await Project.find({
    createdBy: userId,
  });

  return res.status(200).json(
    new ApiResponse(200, {
      data: projects,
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
      createdBy: req.user._id,
      _id: projectId,
    });
    if (!project) {
      throw new ApiError(400, "Invalid project Id");
    }
    return res.status(200).json(new ApiResponse(200, { data: project }));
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
      createdBy: req.user._id,
    });
    if (!project) {
      throw new ApiError(400, "Invalid project ID");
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
      throw new ApiError(400, "You already have a project with this name");
    }

    if (updatedName !== undefined) {
      project.name = updatedName;
    }
    if (updatedDescription !== undefined) {
      project.description = updatedDescription;
    }

    await project.save();

    return res
      .status(200)
      .json(
        new ApiResponse(200, { data: project }, "Project updated successfully"),
      );
  },
);

const deleteProject = asyncHandler(
  async (req: TypedRequest<{}, GetAProjectParam>, res: Response) => {
    // TODO: later delete all the associated things with the product
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const projectId = req.params.projectId;

    // check if this user is owner
    const project = await Project.findOne({
      _id: projectId,
      createdBy: req.user._id,
    });
    if (!project) {
      throw new ApiError(400, "Unauthorized access");
    }

    await Project.deleteOne({ _id: projectId });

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
