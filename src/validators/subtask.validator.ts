import z from "zod";
import { objectId } from "./common.validator.ts";

export const createSubtaskSchema = z.strictObject({
  title: z
    .string({ error: "Title is required" })
    .trim()
    .min(1, "Title is required")
    .max(250, "Subtask title cannot exceed 250 characters"),
  isCompleted: z.boolean({ error: "isCompleted must be a boolean" }).optional(),
});

export type CreateSubtaskInput = z.infer<typeof createSubtaskSchema>;

export const subtaskParamsSchema = z.strictObject({
  projectId: objectId("Project ID"),
  taskId: objectId("Task ID"),
});

export type SubtaskParamsInput = z.infer<typeof subtaskParamsSchema>;

export const updateSubtaskParams = subtaskParamsSchema.extend({
  subtaskId: objectId("Subtask ID"),
});

export type UpdateSubtaskParamsInput = z.infer<typeof updateSubtaskParams>;

export const updateSubtaskSchema = createSubtaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a subtask",
  });

export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>;

export const deleteMultipleSubtaskSchema = z.strictObject({
  subtaskIds: z
    .array(objectId("Subtask ID"))
    .min(1, "At least one subtask ID is required"),
});

export type DeleteMultipleSubtaskInput = z.infer<
  typeof deleteMultipleSubtaskSchema
>;
