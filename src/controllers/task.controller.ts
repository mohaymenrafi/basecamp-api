import type { Response } from "express";
import { asyncHandler } from "../utils/async-handler.ts";
import type { TypedRequest } from "../types/request.ts";
import type {
  CreateTaskInput,
  CreateTaskParamsInput,
  DeleteMultipleTaskInput,
  GetTaskQueryParams,
  UpdateTaskInput,
  UpdateTaskParamsInput,
} from "../validators/task.validator.ts";
import { ApiError } from "../utils/api-error.ts";
import { Task, type ITask } from "../models/tasks.models.ts";
import { Subtask } from "../models/subtask.models.ts";
import { ApiResponse } from "../utils/api-response.ts";
import mongoose, { type QueryFilter } from "mongoose";
import { ProjectMember } from "../models/project-member.models.ts";
import { USER_REF_SELECT } from "../utils/constants.ts";
import { paginate } from "../utils/paginate.ts";

const getTasks = asyncHandler(
  async (
    req: TypedRequest<{}, CreateTaskParamsInput, GetTaskQueryParams>,
    res,
  ) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const { projectId } = req.params;
    const { page, limit, assignedTo, status, sort } = req.query;

    const filter: QueryFilter<ITask> = { projectId };
    if (status) filter.status = status;
    if (assignedTo) {
      filter.assignedTo = assignedTo === "unassigned" ? null : assignedTo;
    }

    const desc = sort.startsWith("-");
    const field = desc ? sort.slice(1) : sort;

    const { items: tasks, pagination } = await paginate({
      model: Task,
      filter,
      page,
      limit,
      populate: [
        { path: "assignedTo", select: USER_REF_SELECT },
        { path: "createdBy", select: USER_REF_SELECT },
      ],
      sort: { [field]: desc ? -1 : 1, _id: desc ? -1 : 1 },
    });

    const taskIds = tasks.map((t) => t._id);

    const counts = await Subtask.aggregate<{
      _id: mongoose.Types.ObjectId;
      total: number;
      done: number;
    }>([
      {
        $match: {
          projectId: new mongoose.Types.ObjectId(projectId),
          taskId: { $in: taskIds },
        },
      },

      {
        $group: {
          _id: "$taskId",
          total: { $sum: 1 },
          done: { $sum: { $cond: ["$isCompleted", 1, 0] } },
        },
      },
    ]);

    const countMap = new Map(
      counts.map((c) => [c._id.toString(), { total: c.total, done: c.done }]),
    );

    const tasksWithCount = tasks.map((task) => ({
      ...task.toJSON(),
      subtaskCount: countMap.get(task._id.toString()) ?? { total: 0, done: 0 },
    }));

    return res
      .status(200)
      .json(new ApiResponse(200, { tasks: tasksWithCount, pagination }));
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

    const subtasks = await Subtask.find({ taskId, projectId }).sort({
      createdAt: 1,
    });

    const done = subtasks.filter((subtask) => subtask.isCompleted).length;

    return res.status(200).json(
      new ApiResponse(200, {
        task: {
          ...task.toJSON(),
          subtaskCount: {
            total: subtasks.length,
            done,
          },
          subtasks,
        },
      }),
    );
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
            400,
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
