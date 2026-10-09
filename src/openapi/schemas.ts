import * as z from "zod";
import { PROJECT_ROLE } from "../models/project-member.models.ts";
import { TASK_STATUS } from "../models/tasks.models.ts";

// Response schemas. They describe what the controllers send today, so Mongo
// documents keep `_id`, `__v` and `createdAt`/`updatedAt`.

const id = z.string().regex(/^[0-9a-fA-F]{24}$/);

const timestamps = {
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  __v: z.number().int(),
};

export const userSchema = z
  .object({
    _id: id,
    username: z.string(),
    email: z.string(),
    fullname: z.string().optional(),
    avatar: z.object({
      url: z.string().optional(),
      localPath: z.string().optional(),
    }),
    isEmailVerified: z.boolean(),
    role: z.enum(["admin", "user", "moderator"]),
    ...timestamps,
  })
  .meta({ id: "User" });

export const projectSchema = z
  .object({
    _id: id,
    name: z.string(),
    description: z.string().optional(),
    createdBy: id,
    ...timestamps,
  })
  .meta({ id: "Project" });

export const projectMemberSchema = z
  .object({
    _id: id,
    projectId: id,
    userId: id,
    role: z.enum(Object.values(PROJECT_ROLE)),
    ...timestamps,
  })
  .meta({ id: "ProjectMember" });

export const taskSchema = z
  .object({
    _id: id,
    projectId: id,
    title: z.string(),
    description: z.string(),
    status: z.enum(Object.values(TASK_STATUS)),
    assignedTo: id.nullable(),
    createdBy: id,
    ...timestamps,
  })
  .meta({ id: "Task" });

export const subtaskSchema = z
  .object({
    _id: id,
    taskId: id,
    projectId: id,
    title: z.string(),
    isCompleted: z.boolean(),
    createdBy: id,
    ...timestamps,
  })
  .meta({ id: "Subtask" });

export const noteSchema = z
  .object({
    _id: id,
    projectId: id,
    title: z.string(),
    content: z.string(),
    createdBy: id,
    ...timestamps,
  })
  .meta({ id: "Note" });

// Every success response is an ApiResponse: { statusCode, data, message, success }.
export const envelope = <T extends z.ZodType>(name: string, data: T) =>
  z
    .object({
      statusCode: z.number().int(),
      data,
      message: z.string(),
      success: z.boolean(),
    })
    .meta({ id: name });

// Shape sent by the error handler (src/middlewares/error-handler.ts).
export const apiErrorResponseSchema = z
  .object({
    success: z.literal(false),
    message: z.string(),
    errors: z.array(
      z.union([
        z.string(),
        z.object({ field: z.string(), message: z.string() }),
      ]),
    ),
    data: z.null(),
  })
  .meta({ id: "ApiErrorResponse" });

export const emptyData = z.object({});
export const deletedCountData = z.object({ deletedCount: z.number().int() });
export const tokensData = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});
