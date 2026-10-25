import z from "zod";
import { objectId } from "./common.validator.ts";

export const createNoteSchema = z.strictObject({
  title: z
    .string({ error: "Note title is required" })
    .trim()
    .min(1, "Note title is required")
    .max(250, "Title can not exceed 250 characters"),
  content: z
    .string({ error: "Note details are required" })
    .trim()
    .min(1, "Note details are required")
    .max(5000, "Note content can not exceed 5000 characters"),
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;

export const createNoteParams = z.strictObject({
  projectId: objectId("Project ID"),
});

export type CreateNoteParamInput = z.infer<typeof createNoteParams>;

export const updateNoteSchema = createNoteSchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one property is required",
  );

export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;

export const updateNoteParams = createNoteParams.extend({
  noteId: objectId("Note ID"),
});

export type UpdateNoteParams = z.infer<typeof updateNoteParams>;

export const deleteMultipleNotesSchema = z.strictObject({
  noteIds: z
    .array(objectId("Note ID"))
    .min(1, "At least one note ID is required"),
});

export type DeleteMultipleNotesInput = z.infer<
  typeof deleteMultipleNotesSchema
>;
