import * as z from "zod";
import { objectId } from "./common.validator.ts";

export const createProjectSchema = z.strictObject({
  name: z
    .string({ error: "Project name is required" })
    .trim()
    .min(3, "Project name need to have at least 3 characters")
    .max(100, "Project name can not excced 100 characters"),
  description: z
    .string()
    .trim()
    .max(1000, "Project description can not exceed 1000 characters")
    .optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const getProjectParamSchema = z.strictObject({
  projectId: objectId("Project ID"),
});

export type GetAProjectParam = z.infer<typeof getProjectParamSchema>;

export const updateProjectSchema = z.strictObject({
  name: z
    .string({ error: "Project name is required" })
    .trim()
    .min(3, "Project name need to have at least 3 characters")
    .max(100, "Project name can not excced 100 characters")
    .optional(),
  description: z.string().trim().optional(),
});

export type updateProjectInput = z.infer<typeof updateProjectSchema>;

export const getProjectsQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type GetProjectsQuery = z.infer<typeof getProjectsQuerySchema>;
