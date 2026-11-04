import * as z from "zod";
import { PROJECT_ROLE } from "../models/project-member.models.ts";
import { TASK_STATUS } from "../models/tasks.models.ts";
import { ErrorCode } from "../utils/error-code.ts";

// Response schemas. They describe what the controllers send after the toJSON
// plugin (src/db/to-json.plugin.ts): `_id` becomes `id`, `__v` is dropped, and
// user references are populated into `UserRef` objects.

const id = z.string().regex(/^[0-9a-fA-F]{24}$/);

const timestamps = {
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
};

export const userSchema = z
  .object({
    id,
    username: z.string(),
    email: z.string(),
    fullname: z.string().optional(),
    avatar: z.object({
      url: z.string().optional(),
      localPath: z.string().optional(),
    }),
    isEmailVerified: z.boolean(),
    ...timestamps,
  })
  .meta({ id: "User" });

// A populated user reference. Controllers populate with USER_REF_SELECT, so
// email and other private fields are never included.
export const userRefSchema = z
  .object({
    id,
    username: z.string(),
    fullname: z.string().optional(),
    avatar: z.object({
      url: z.string().optional(),
      localPath: z.string().optional(),
    }),
  })
  .meta({ id: "UserRef" });

const projectRoleSchema = z.enum(Object.values(PROJECT_ROLE));

// Target shape from backlog section 9.1: `createdBy` is a plain id, and
// `myRole` is the logged-in user's role in the project.
export const projectSchema = z
  .object({
    id,
    name: z.string(),
    description: z.string(),
    createdBy: id,
    myRole: projectRoleSchema,
    ...timestamps,
  })
  .meta({ id: "Project" });

// `GET /projects` adds the member count.
export const projectListItemSchema = projectSchema
  .extend({ memberCount: z.number().int() })
  .meta({ id: "ProjectListItem" });

// The user inside a member row. Members also expose `email` (see
// MEMBER_REF_SELECT), which `UserRef` never has.
export const memberUserSchema = userRefSchema
  .extend({ email: z.string() })
  .meta({ id: "MemberUser" });

// Target shape from backlog section 9.1: `id` is the membership id.
export const projectMemberSchema = z
  .object({
    id,
    user: memberUserSchema,
    role: projectRoleSchema,
    joinedAt: z.iso.datetime(),
  })
  .meta({ id: "ProjectMember" });

export const taskSchema = z
  .object({
    id,
    projectId: id,
    title: z.string(),
    description: z.string(),
    status: z.enum(Object.values(TASK_STATUS)),
    assignedTo: userRefSchema.nullable(),
    createdBy: userRefSchema,
    ...timestamps,
  })
  .meta({ id: "Task" });

export const subtaskSchema = z
  .object({
    id,
    taskId: id,
    projectId: id,
    title: z.string(),
    isCompleted: z.boolean(),
    createdBy: userRefSchema,
    ...timestamps,
  })
  .meta({ id: "Subtask" });

const subtaskCountSchema = z
  .object({
    total: z.number().int(),
    done: z.number().int(),
  })
  .meta({ id: "SubtaskCount" });

// `GET /tasks` adds the subtask progress to every task.
export const taskListItemSchema = taskSchema
  .extend({ subtaskCount: subtaskCountSchema })
  .meta({ id: "TaskListItem" });

// `GET /tasks/:taskId` adds the progress and the subtasks themselves. The
// subtasks are not populated here, so `createdBy` is a plain id.
export const taskDetailSchema = taskSchema
  .extend({
    subtaskCount: subtaskCountSchema,
    subtasks: z.array(
      subtaskSchema.extend({ createdBy: id }).meta({ id: "TaskDetailSubtask" }),
    ),
  })
  .meta({ id: "TaskDetail" });

export const noteSchema = z
  .object({
    id,
    projectId: id,
    title: z.string(),
    content: z.string(),
    createdBy: userRefSchema,
    ...timestamps,
  })
  .meta({ id: "Note" });

// Sent by list endpoints next to the items (src/utils/paginate.ts).
export const paginationSchema = z
  .object({
    total: z.number().int(),
    totalPages: z.number().int(),
    hasNextPage: z.boolean(),
    hasPrevPage: z.boolean(),
    page: z.number().int(),
    limit: z.number().int(),
  })
  .meta({ id: "Pagination" });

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
    statusCode: z.number().int(),
    code: z.enum(Object.values(ErrorCode) as [ErrorCode, ...ErrorCode[]]),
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
