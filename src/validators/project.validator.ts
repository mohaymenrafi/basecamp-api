import * as z from "zod";
import { objectId } from "./common.validator.ts";

export const createProjectSchema = z.object({
  name: z
    .string({ error: "Project name is required" })
    .trim()
    .min(3, "Project name need to have at least 3 characters")
    .max(100, "Project name can not excced 100 characters"),
  description: z.string().trim().optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const getProjectParamSchema = z.object({
  projectId: objectId("Project ID"),
});

export type GetAProjectParam = z.infer<typeof getProjectParamSchema>;

export const updateProjectSchema = z.object({
  name: z
    .string({ error: "Project name is required" })
    .trim()
    .min(3, "Project name need to have at least 3 characters")
    .max(100, "Project name can not excced 100 characters")
    .optional(),
  description: z.string().trim().optional(),
});

export type updateProjectInput = z.infer<typeof updateProjectSchema>;
