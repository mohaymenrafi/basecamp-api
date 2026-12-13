import * as z from "zod";
import { createDocument } from "zod-openapi";
import type { ZodOpenApiOperationObject } from "zod-openapi";

import {
  changePasswordSchema,
  emailVerificationTokenSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  resetPasswordTokenSchema,
} from "../validators/auth.validator.ts";
import {
  createProjectSchema,
  getProjectParamSchema,
  updateProjectSchema,
} from "../validators/project.validator.ts";
import {
  addProjectMemberSchema,
  updateProjectMemberParamsSchema,
  updateProjectMemberSchema,
} from "../validators/project-member.validator.ts";
import {
  createTaskParams,
  createTaskSchema,
  deleteMultipleTaskSchema,
  getTaskQuerySchema,
  updateTaskParams,
  updateTaskSchema,
} from "../validators/task.validator.ts";
import {
  createSubtaskSchema,
  deleteMultipleSubtaskSchema,
  subtaskParamsSchema,
  updateSubtaskParams,
  updateSubtaskSchema,
} from "../validators/subtask.validator.ts";
import {
  createNoteParams,
  createNoteSchema,
  deleteMultipleNotesSchema,
  updateNoteParams,
  updateNoteSchema,
} from "../validators/notes.validator.ts";
import { getPaginateQuerySchema } from "../validators/shared.validator.ts";
import {
  apiErrorResponseSchema,
  deletedCountData,
  emptyData,
  envelope,
  noteListItemSchema,
  noteSchema,
  paginationSchema,
  projectListItemSchema,
  projectMemberSchema,
  projectRoleSchema,
  projectSchema,
  subtaskSchema,
  taskDetailSchema,
  taskListItemSchema,
  taskSchema,
  tokensData,
  userSchema,
} from "./schemas.ts";

type Op = {
  operationId: string;
  tag: string;
  summary: string;
  /** Request validators, the same ones the `validate` middleware uses. */
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodObject;
  /** Response `data` payload. The envelope schema is named `<Name>Response`. */
  response: { status?: 200 | 201; name: string; data: z.ZodType };
  /** Needs a logged-in user (cookieAuth). */
  auth?: boolean;
  /** Error statuses this endpoint can return. */
  errors?: (400 | 401 | 403 | 404 | 409 | 422)[];
};

const errorDescriptions = {
  400: "Bad request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not found",
  409: "Conflict",
  422: "Validation failed",
} as const;

const op = (o: Op): ZodOpenApiOperationObject => {
  const errors = new Set(o.errors);
  if (o.auth) errors.add(401);
  if (o.params || o.query || o.body) errors.add(422);

  return {
    operationId: o.operationId,
    tags: [o.tag],
    summary: o.summary,
    ...(o.auth && { security: [{ cookieAuth: [] }] }),
    requestParams: (o.params || o.query) && {
      ...(o.params && { path: o.params }),
      ...(o.query && { query: o.query }),
    },
    requestBody: o.body && {
      content: { "application/json": { schema: o.body } },
    },
    responses: {
      [o.response.status ?? 200]: {
        description: "Success",
        content: {
          "application/json": {
            schema: envelope(`${o.response.name}Response`, o.response.data),
          },
        },
      },
      ...Object.fromEntries(
        [...errors].map((status) => [
          status,
          {
            description: errorDescriptions[status],
            content: { "application/json": { schema: apiErrorResponseSchema } },
          },
        ]),
      ),
    },
  };
};

const memberOnly = [403, 404] as const;

export const openApiDocument = createDocument({
  openapi: "3.1.0",
  info: {
    title: "Project Camp API",
    version: "1.0.0",
    description:
      "Every success response is wrapped in `{ statusCode, data, message, success }`. Errors use `ApiErrorResponse`.",
  },
  servers: [{ url: "/api/v1" }],
  tags: [
    { name: "Health" },
    { name: "Auth" },
    { name: "Projects" },
    { name: "Members" },
    { name: "Tasks" },
    { name: "Subtasks" },
    { name: "Notes" },
  ],
  paths: {
    "/health": {
      get: op({
        operationId: "healthCheck",
        tag: "Health",
        summary: "Check that the server is running",
        response: {
          name: "HealthCheck",
          data: z.object({ message: z.string() }),
        },
      }),
    },

    // Auth
    "/users/register": {
      post: op({
        operationId: "registerUser",
        tag: "Auth",
        summary: "Register a new user",
        body: registerSchema,
        response: {
          status: 201,
          name: "RegisterUser",
          data: z.object({ user: userSchema }),
        },
        errors: [409],
      }),
    },
    "/users/login": {
      post: op({
        operationId: "loginUser",
        tag: "Auth",
        summary: "Log in with email or username. Sets the auth cookies.",
        body: loginSchema,
        response: {
          name: "LoginUser",
          data: z.object({ user: userSchema, ...tokensData.shape }),
        },
        errors: [400, 404],
      }),
    },
    "/users/logout": {
      post: op({
        operationId: "logoutUser",
        tag: "Auth",
        summary:
          "Log out of the current device only and clear the auth cookies",
        auth: true,
        response: { name: "LogoutUser", data: emptyData },
      }),
    },
    "/users/logout-all": {
      post: op({
        operationId: "logoutAllDevices",
        tag: "Auth",
        summary:
          "Log out of all devices (ends every session) and clear the auth cookies",
        auth: true,
        response: { name: "LogoutAllDevices", data: emptyData },
      }),
    },
    "/users/me": {
      get: op({
        operationId: "getCurrentUser",
        tag: "Auth",
        summary: "Get the logged-in user",
        auth: true,
        // `data` is the user itself, not wrapped in `{ user }`.
        response: { name: "GetCurrentUser", data: userSchema },
      }),
    },
    "/users/change-password": {
      post: op({
        operationId: "changePassword",
        tag: "Auth",
        summary:
          "Change the password of the logged-in user. Ends the sessions of all other devices.",
        auth: true,
        body: changePasswordSchema,
        response: { name: "ChangePassword", data: emptyData },
        errors: [400, 403, 404],
      }),
    },
    "/users/resend-email-verification": {
      post: op({
        operationId: "resendEmailVerification",
        tag: "Auth",
        summary:
          "Send the verification email again. Answers 200 for an unknown email, so it does not reveal which emails have accounts.",
        body: forgotPasswordSchema,
        response: { name: "ResendEmailVerification", data: emptyData },
        errors: [400],
      }),
    },
    "/users/verify-email/{verificationToken}": {
      get: op({
        operationId: "verifyEmail",
        tag: "Auth",
        summary: "Verify an email address with the emailed token",
        params: emailVerificationTokenSchema,
        response: {
          name: "VerifyEmail",
          data: z.object({ isEmailVerified: z.boolean() }),
        },
        errors: [400],
      }),
    },
    "/users/refresh-token": {
      post: op({
        operationId: "refreshAccessToken",
        tag: "Auth",
        summary:
          "Get a new access token and a new refresh token from the refresh token cookie. Each refresh token works one time.",
        response: { name: "RefreshAccessToken", data: tokensData },
        errors: [401],
      }),
    },
    "/users/forgot-password": {
      post: op({
        operationId: "forgotPassword",
        tag: "Auth",
        summary: "Email a password reset link",
        body: forgotPasswordSchema,
        response: { name: "ForgotPassword", data: emptyData },
        errors: [400],
      }),
    },
    "/users/reset-password/{resetToken}": {
      post: op({
        operationId: "resetPassword",
        tag: "Auth",
        summary: "Set a new password with the emailed token",
        params: resetPasswordTokenSchema,
        body: resetPasswordSchema,
        response: { name: "ResetPassword", data: emptyData },
        errors: [400, 404],
      }),
    },

    // Projects
    "/projects": {
      get: op({
        operationId: "listProjects",
        tag: "Projects",
        summary: "List the projects the logged-in user is a member of",
        auth: true,
        query: getPaginateQuerySchema,
        response: {
          name: "ListProjects",
          data: z.object({
            projects: z.array(projectListItemSchema),
            pagination: paginationSchema,
          }),
        },
      }),
      post: op({
        operationId: "createProject",
        tag: "Projects",
        summary: "Create a project. The creator becomes its owner.",
        auth: true,
        body: createProjectSchema,
        response: {
          status: 201,
          name: "CreateProject",
          data: z.object({ id: z.string(), name: z.string() }),
        },
        errors: [409],
      }),
    },
    "/projects/{projectId}": {
      get: op({
        operationId: "getProject",
        tag: "Projects",
        summary: "Get a project",
        auth: true,
        params: getProjectParamSchema,
        response: {
          name: "GetProject",
          // The role comes beside the project, not inside it.
          data: z.object({ project: projectSchema, role: projectRoleSchema }),
        },
        errors: [404],
      }),
      patch: op({
        operationId: "updateProject",
        tag: "Projects",
        summary: "Update a project",
        auth: true,
        params: getProjectParamSchema,
        body: updateProjectSchema,
        response: {
          name: "UpdateProject",
          data: z.object({ project: projectSchema }),
        },
        errors: [404, 409],
      }),
      delete: op({
        operationId: "deleteProject",
        tag: "Projects",
        summary: "Delete a project",
        auth: true,
        params: getProjectParamSchema,
        response: { name: "DeleteProject", data: emptyData },
        errors: [404],
      }),
    },

    // Members
    "/projects/{projectId}/members": {
      get: op({
        operationId: "listMembers",
        tag: "Members",
        summary: "List the members of a project",
        auth: true,
        params: getProjectParamSchema,
        response: {
          name: "ListMembers",
          data: z.object({ members: z.array(projectMemberSchema) }),
        },
        errors: [...memberOnly],
      }),
      post: op({
        operationId: "addMember",
        tag: "Members",
        summary: "Add a registered user to a project (owner or admin)",
        auth: true,
        params: getProjectParamSchema,
        body: addProjectMemberSchema,
        response: {
          status: 201,
          name: "AddMember",
          data: z.object({ id: z.string() }),
        },
        errors: [...memberOnly, 409],
      }),
    },
    "/projects/{projectId}/members/{userId}": {
      put: op({
        operationId: "updateMember",
        tag: "Members",
        summary: "Change the role of a member (owner or admin)",
        auth: true,
        params: updateProjectMemberParamsSchema,
        body: updateProjectMemberSchema,
        response: { name: "UpdateMember", data: emptyData },
        errors: [...memberOnly],
      }),
      delete: op({
        operationId: "removeMember",
        tag: "Members",
        summary: "Remove a member from a project (owner or admin)",
        auth: true,
        params: updateProjectMemberParamsSchema,
        response: { name: "RemoveMember", data: emptyData },
        errors: [...memberOnly],
      }),
    },

    // Tasks
    "/projects/{projectId}/tasks": {
      get: op({
        operationId: "listTasks",
        tag: "Tasks",
        summary: "List the tasks of a project",
        auth: true,
        params: createTaskParams,
        query: getTaskQuerySchema,
        response: {
          name: "ListTasks",
          data: z.object({
            tasks: z.array(taskListItemSchema),
            pagination: paginationSchema,
          }),
        },
        errors: [...memberOnly],
      }),
      post: op({
        operationId: "createTask",
        tag: "Tasks",
        summary: "Create a task",
        auth: true,
        params: createTaskParams,
        body: createTaskSchema,
        response: {
          status: 201,
          name: "CreateTask",
          data: z.object({ task: taskSchema }),
        },
        errors: [...memberOnly],
      }),
      delete: op({
        operationId: "deleteTasks",
        tag: "Tasks",
        summary: "Delete several tasks (owner or admin)",
        auth: true,
        params: createTaskParams,
        body: deleteMultipleTaskSchema,
        response: { name: "DeleteTasks", data: deletedCountData },
        errors: [...memberOnly],
      }),
    },
    "/projects/{projectId}/tasks/{taskId}": {
      get: op({
        operationId: "getTask",
        tag: "Tasks",
        summary: "Get a task",
        auth: true,
        params: updateTaskParams,
        response: {
          name: "GetTask",
          data: z.object({ task: taskDetailSchema }),
        },
        errors: [...memberOnly],
      }),
      patch: op({
        operationId: "updateTask",
        tag: "Tasks",
        summary: "Update a task",
        auth: true,
        params: updateTaskParams,
        body: updateTaskSchema,
        response: { name: "UpdateTask", data: z.object({ task: taskSchema }) },
        errors: [...memberOnly],
      }),
      delete: op({
        operationId: "deleteTask",
        tag: "Tasks",
        summary: "Delete a task (owner or admin)",
        auth: true,
        params: updateTaskParams,
        response: { name: "DeleteTask", data: deletedCountData },
        errors: [...memberOnly],
      }),
    },

    // Subtasks
    "/projects/{projectId}/tasks/{taskId}/subtasks": {
      get: op({
        operationId: "listSubtasks",
        tag: "Subtasks",
        summary: "List the subtasks of a task",
        auth: true,
        params: subtaskParamsSchema,
        response: {
          name: "ListSubtasks",
          data: z.object({ subtasks: z.array(subtaskSchema) }),
        },
        errors: [...memberOnly],
      }),
      post: op({
        operationId: "createSubtask",
        tag: "Subtasks",
        summary: "Create a subtask",
        auth: true,
        params: subtaskParamsSchema,
        body: createSubtaskSchema,
        response: {
          status: 201,
          name: "CreateSubtask",
          data: z.object({ subtask: subtaskSchema }),
        },
        errors: [...memberOnly],
      }),
      delete: op({
        operationId: "deleteSubtasks",
        tag: "Subtasks",
        summary: "Delete several subtasks",
        auth: true,
        params: subtaskParamsSchema,
        body: deleteMultipleSubtaskSchema,
        response: { name: "DeleteSubtasks", data: deletedCountData },
        errors: [...memberOnly],
      }),
    },
    "/projects/{projectId}/tasks/{taskId}/subtasks/{subtaskId}": {
      get: op({
        operationId: "getSubtask",
        tag: "Subtasks",
        summary: "Get a subtask",
        auth: true,
        params: updateSubtaskParams,
        response: {
          name: "GetSubtask",
          data: z.object({ subtask: subtaskSchema }),
        },
        errors: [...memberOnly],
      }),
      patch: op({
        operationId: "updateSubtask",
        tag: "Subtasks",
        summary: "Update a subtask",
        auth: true,
        params: updateSubtaskParams,
        body: updateSubtaskSchema,
        response: {
          name: "UpdateSubtask",
          data: z.object({ subtask: subtaskSchema }),
        },
        errors: [...memberOnly],
      }),
      delete: op({
        operationId: "deleteSubtask",
        tag: "Subtasks",
        summary: "Delete a subtask",
        auth: true,
        params: updateSubtaskParams,
        response: { name: "DeleteSubtask", data: emptyData },
        errors: [...memberOnly],
      }),
    },

    // Notes
    "/projects/{projectId}/notes": {
      get: op({
        operationId: "listNotes",
        tag: "Notes",
        summary: "List the notes of a project",
        auth: true,
        params: createNoteParams,
        query: getPaginateQuerySchema,
        response: {
          name: "ListNotes",
          data: z.object({
            notes: z.array(noteListItemSchema),
            pagination: paginationSchema,
          }),
        },
        errors: [...memberOnly],
      }),
      post: op({
        operationId: "createNote",
        tag: "Notes",
        summary: "Create a note",
        auth: true,
        params: createNoteParams,
        body: createNoteSchema,
        response: {
          status: 201,
          name: "CreateNote",
          data: z.object({ note: noteSchema }),
        },
        errors: [...memberOnly],
      }),
      delete: op({
        operationId: "deleteNotes",
        tag: "Notes",
        summary: "Delete several notes (owner or admin)",
        auth: true,
        params: createNoteParams,
        body: deleteMultipleNotesSchema,
        response: { name: "DeleteNotes", data: deletedCountData },
        errors: [...memberOnly],
      }),
    },
    "/projects/{projectId}/notes/{noteId}": {
      get: op({
        operationId: "getNote",
        tag: "Notes",
        summary: "Get a note",
        auth: true,
        params: updateNoteParams,
        response: { name: "GetNote", data: z.object({ note: noteSchema }) },
        errors: [...memberOnly],
      }),
      patch: op({
        operationId: "updateNote",
        tag: "Notes",
        summary: "Update a note",
        auth: true,
        params: updateNoteParams,
        body: updateNoteSchema,
        response: { name: "UpdateNote", data: z.object({ note: noteSchema }) },
        errors: [...memberOnly],
      }),
      delete: op({
        operationId: "deleteNote",
        tag: "Notes",
        summary: "Delete a note (owner or admin)",
        auth: true,
        params: updateNoteParams,
        response: { name: "DeleteNote", data: deletedCountData },
        errors: [...memberOnly],
      }),
    },
  },
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "accessToken" },
    },
  },
});
