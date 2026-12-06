import z from "zod";
import { objectId } from "./common.validator.ts";
import { TASK_STATUS } from "../models/tasks.models.ts";
import { getPaginateQuerySchema } from "./shared.validator.ts";

export const TASK_SORT_FIELDS = [
  "createdAt",
  "-createdAt",
  "updatedAt",
  "-updatedAt",
  "title",
  "-title",
] as const;

export const createTaskSchema = z.strictObject({
  title: z
    .string({ error: "Taks title is required" })
    .trim()
    .min(1, "Task title is required")
    .max(250, "Task title cannot exceed 250 characters"),
  status: z.enum(TASK_STATUS, { error: "Invalid task status" }).optional(),
  assignedTo: objectId("Assigned user").nullable().optional(),
  description: z
    .string()
    .trim()
    .max(5000, "Description cannot exceed 5000 characters")
    .optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const createTaskParams = z.strictObject({
  projectId: objectId("Project ID"),
});

export type CreateTaskParamsInput = z.infer<typeof createTaskParams>;

export const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a task",
  });

export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const updateTaskParams = z.strictObject({
  projectId: objectId("Project ID"),
  taskId: objectId("Task ID"),
});

export type UpdateTaskParamsInput = z.infer<typeof updateTaskParams>;

export const deleteMultipleTaskSchema = z.strictObject({
  taskIds: z
    .array(objectId("Task ID"))
    .min(1, "At least one task ID is required"),
});

export type DeleteMultipleTaskInput = z.infer<typeof deleteMultipleTaskSchema>;

export const getTaskQuerySchema = getPaginateQuerySchema.extend({
  status: z.enum(TASK_STATUS).optional(),
  sort: z.enum(TASK_SORT_FIELDS).default("-createdAt"),
  assignedTo: z
    .union([objectId("Assigned user"), z.literal("unassigned")], {
      error: "assignedTo must be a user ID or 'unassigned'",
    })
    .optional(),
});

export type GetTaskQueryParams = z.infer<typeof getTaskQuerySchema>;
