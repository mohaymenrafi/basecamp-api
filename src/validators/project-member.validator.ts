import * as z from "zod";
import { PROJECT_ROLE } from "../models/project-member.models.ts";

export const addProjectMemberSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .pipe(z.email("Email is invalid")),
  role: z.enum(PROJECT_ROLE),
});

export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;

export const updateProjectMemberSchema = z.object({
  projectId: z.string({ error: "Project ID is required" }).trim(),
  userId: z.string({ error: "Project ID is required" }).trim(),
});

export type updateProjectMemberParam = z.infer<
  typeof updateProjectMemberSchema
>;
