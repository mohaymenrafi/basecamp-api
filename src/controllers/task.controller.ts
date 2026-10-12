import type { Response } from "express";
import { asyncHandler } from "../utils/async-handler.ts";
import type { TypedRequest } from "../types/request.ts";
import type {
  CreateTaskInput,
  CreateTaskParamsInput,
  DeleteMultipleTaskInput,
  UpdateTaskInput,
  UpdateTaskParamsInput,
} from "../validators/task.validator.ts";
import { ApiError } from "../utils/api-error.ts";
import { Task } from "../models/tasks.models.ts";
import { Subtask } from "../models/subtask.models.ts";
import { ApiResponse } from "../utils/api-response.ts";
import mongoose from "mongoose";
import { ProjectMember } from "../models/project-member.models.ts";
import { USER_REF_SELECT } from "../utils/constants.ts";

const getTasks = asyncHandler(
  async (req: TypedRequest<{}, CreateTaskParamsInput>, res) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const { projectId } = req.params;

    const tasks = await Task.find({ projectId }).populate(
      "assignedTo createdBy",
      USER_REF_SELECT,
    );

    return res.status(200).json(new ApiResponse(200, { tasks }));
  },
);

const createTask = asyncHandler(
  async (
    req: TypedRequest<CreateTaskInput, CreateTaskParamsInput>,
    res: Response,
  ) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const { projectId } = req.params;
    const { title, status, assignedTo, description } = req.body;

    if (assignedTo !== undefined) {
      if (assignedTo !== null) {
        const doesUserExistOnProject = await ProjectMember.exists({
          projectId,
          userId: assignedTo,
        });

        if (!doesUserExistOnProject) {
          throw new ApiError(
            400,
            "Assigned user is not a member of the project",
          );
        }
      }
    }

    const payloadObj = {
      projectId,
      title,
      status,
      assignedTo,
      description,
      createdBy: req.user._id,
    };

    const task = await Task.create(payloadObj);
    await task.populate("assignedTo createdBy", USER_REF_SELECT);
    return res.status(201).json(
      new ApiResponse(
        201,
        {
          task,
        },
        "New task created",
      ),
    );
  },
);

const getATask = asyncHandler(
  async (req: TypedRequest<{}, UpdateTaskParamsInput>, res) => {
    const { projectId, taskId } = req.params;

    const task = await Task.findOne({
      projectId,
      _id: taskId,
    }).populate("assignedTo createdBy", USER_REF_SELECT);
    if (!task) {
      throw new ApiError(404, "Task not found in this project");
    }
    return res.status(200).json(new ApiResponse(200, { task }));
  },
);

const updateTask = asyncHandler(
  async (
    req: TypedRequest<UpdateTaskInput, UpdateTaskParamsInput>,
    res: Response,
  ) => {
    const { projectId, taskId } = req.params;
    const { title, description, assignedTo, status } = req.body;

    const task = await Task.findOne({
      projectId,
      _id: taskId,
    });
    if (!task) {
      throw new ApiError(404, "Task not found in this project");
    }

    if (assignedTo !== undefined) {
      if (assignedTo !== null) {
        const doesUserExistOnProject = await ProjectMember.exists({
          projectId,
          userId: assignedTo,
        });

        if (!doesUserExistOnProject) {
          throw new ApiError(
            404,
            "Assigned user is not a member of the project",
          );
        }
      }
    }

    const updates = { title, description, status, assignedTo };
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        task.set(key, value);
      }
    }
    await task.save();
    await task.populate("assignedTo createdBy", USER_REF_SELECT);

    return res.status(200).json(new ApiResponse(200, { task }));
  },
);

const deleteTask = asyncHandler(
  async (req: TypedRequest<{}, UpdateTaskParamsInput>, res: Response) => {
    const { projectId, taskId } = req.params;
    let deletedCount = 0;

    await mongoose.connection.transaction(async (session) => {
      const result = await Task.deleteOne(
        {
          projectId,
          _id: taskId,
        },
        { session },
      );
      if (result.deletedCount === 0) {
        throw new ApiError(404, "Task not found in this project");
      }
      await Subtask.deleteMany(
        {
          projectId,
          taskId,
        },
        { session },
      );
      deletedCount = result.deletedCount;
    });

    return res
      .status(200)
      .json(
        new ApiResponse(200, { deletedCount }, "Task deleted successfully"),
      );
  },
);

const deleteMultipleTasks = asyncHandler(
  async (
    req: TypedRequest<DeleteMultipleTaskInput, CreateTaskParamsInput>,
    res: Response,
  ) => {
    const { projectId } = req.params;
    const { taskIds } = req.body;

    let deletedCount = 0;

    await mongoose.connection.transaction(async (session) => {
      const result = await Task.deleteMany(
        {
          _id: { $in: taskIds },
          projectId,
        },
        { session },
      );
      if (result.deletedCount === 0) {
        throw new ApiError(404, "No tasks found to delete");
      }

      await Subtask.deleteMany(
        {
          projectId,
          taskId: { $in: taskIds },
        },
        { session },
      );

      deletedCount = result.deletedCount;
    });

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { deletedCount: deletedCount },
          "Tasks deleted successfully",
        ),
      );
  },
);

export {
  createTask,
  getTasks,
  updateTask,
  deleteTask,
  getATask,
  deleteMultipleTasks,
};
