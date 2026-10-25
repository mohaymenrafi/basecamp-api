import * as z from "zod";
import { PROJECT_ROLE } from "../models/project-member.models.ts";
import { objectId } from "./common.validator.ts";

export const addProjectMemberSchema = z.strictObject({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .pipe(z.email("Email is invalid")),
  role: z.enum([PROJECT_ROLE.ADMIN, PROJECT_ROLE.MEMBER]),
});

export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;

export const updateProjectMemberParamsSchema = z.strictObject({
  projectId: objectId("Project ID"),
  userId: objectId("User ID"),
});

export type UpdateProjectMemberParam = z.infer<
  typeof updateProjectMemberParamsSchema
>;

export const updateProjectMemberSchema = z.strictObject({
  role: z.enum([PROJECT_ROLE.ADMIN, PROJECT_ROLE.MEMBER]),
});

export type UpdateProjectMemberInput = z.infer<
  typeof updateProjectMemberSchema
>;
