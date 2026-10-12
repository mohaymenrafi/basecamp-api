import type { Response } from "express";
import { asyncHandler } from "../utils/async-handler.ts";
import type { TypedRequest } from "../types/request.ts";
import type {
  CreateSubtaskInput,
  DeleteMultipleSubtaskInput,
  SubtaskParamsInput,
  UpdateSubtaskInput,
  UpdateSubtaskParamsInput,
} from "../validators/subtask.validator.ts";
import { Subtask } from "../models/subtask.models.ts";
import { ApiError } from "../utils/api-error.ts";
import { ApiResponse } from "../utils/api-response.ts";
import { Task } from "../models/tasks.models.ts";
import { USER_REF_SELECT } from "../utils/constants.ts";

const createSubtask = asyncHandler(
  async (
    req: TypedRequest<CreateSubtaskInput, SubtaskParamsInput>,
    res: Response,
  ) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const { projectId, taskId } = req.params;
    const { title, isCompleted = false } = req.body;

    const taskExists = await Task.exists({ _id: taskId, projectId });
    if (!taskExists) throw new ApiError(404, "Task not found in this project");

    const subtask = await Subtask.create({
      title,
      isCompleted,
      projectId,
      taskId,
      createdBy: req.user._id,
    });

    await subtask.populate("createdBy", USER_REF_SELECT);

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          subtask,
        },
        "New subtask created",
      ),
    );
  },
);

const getAllSubtasks = asyncHandler(
  async (req: TypedRequest<{}, SubtaskParamsInput>, res) => {
    const { taskId, projectId } = req.params;

    const taskExists = await Task.exists({ _id: taskId, projectId });
    if (!taskExists) throw new ApiError(404, "Task not found in this project");

    const subtasks = await Subtask.find({
      projectId,
      taskId,
    })
      .sort({
        createdAt: 1,
      })
      .populate("createdBy", USER_REF_SELECT);

    return res.status(200).json(new ApiResponse(200, { subtasks }));
  },
);

const getASubtask = asyncHandler(
  async (req: TypedRequest<{}, UpdateSubtaskParamsInput>, res: Response) => {
    const { taskId, projectId, subtaskId } = req.params;

    const taskExists = await Task.exists({ _id: taskId, projectId });
    if (!taskExists) {
      throw new ApiError(404, "Task not found in this project");
    }

    const subtask = await Subtask.findOne({
      taskId,
      projectId,
      _id: subtaskId,
    }).populate("createdBy", USER_REF_SELECT);

    if (!subtask) {
      throw new ApiError(404, "Subtask not found in the task");
    }

    return res.status(200).json(new ApiResponse(200, { subtask }));
  },
);

const updateASubtask = asyncHandler(
  async (
    req: TypedRequest<UpdateSubtaskInput, UpdateSubtaskParamsInput>,
    res: Response,
  ) => {
    const { title, isCompleted } = req.body;
    const { projectId, taskId, subtaskId } = req.params;

    const taskExists = await Task.exists({ _id: taskId, projectId });
    if (!taskExists) {
      throw new ApiError(404, "Task not found in this project");
    }

    const subtask = await Subtask.findOne({
      _id: subtaskId,
      projectId,
      taskId,
    });

    if (!subtask) {
      throw new ApiError(404, "Subtask not found in the task");
    }

    if (title !== undefined) {
      subtask.title = title;
    }
    if (isCompleted !== undefined) {
      subtask.isCompleted = isCompleted;
    }

    const updatedSubtask = await subtask.save();
    await updatedSubtask.populate("createdBy", USER_REF_SELECT);

    return res.status(200).json(
      new ApiResponse(200, {
        subtask: updatedSubtask,
      }),
    );
  },
);
const deleteASubtask = asyncHandler(
  async (req: TypedRequest<{}, UpdateSubtaskParamsInput>, res: Response) => {
    const { projectId, taskId, subtaskId } = req.params;

    const taskExists = await Task.exists({ _id: taskId, projectId });
    if (!taskExists) throw new ApiError(404, "Task not found in this project");

    const result = await Subtask.deleteOne({
      _id: subtaskId,
      projectId,
      taskId,
    });

    if (result.deletedCount === 0) {
      throw new ApiError(404, "Subtask not found in the task");
    }

    return res
      .status(200)
      .json(new ApiResponse(200, {}, "Subtask deleted successfully"));
  },
);
const deleteMultipleSubtask = asyncHandler(
  async (
    req: TypedRequest<DeleteMultipleSubtaskInput, SubtaskParamsInput>,
    res: Response,
  ) => {
    const { projectId, taskId } = req.params;

    const taskExists = await Task.exists({ _id: taskId, projectId });
    if (!taskExists) throw new ApiError(404, "Task not found in this project");

    const { subtaskIds } = req.body;
    const result = await Subtask.deleteMany({
      _id: { $in: subtaskIds },
      projectId,
      taskId,
    });

    if (result.deletedCount === 0) {
      throw new ApiError(404, "No subtask found to delete");
    }

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          deletedCount: result.deletedCount,
        },
        "Subtasks deleted successfully",
      ),
    );
  },
);

export {
  createSubtask,
  getAllSubtasks,
  getASubtask,
  updateASubtask,
  deleteASubtask,
  deleteMultipleSubtask,
};
