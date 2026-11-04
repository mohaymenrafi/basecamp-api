import mongoose, { Schema, type InferSchemaType } from "mongoose";

const notesSchema = new Schema(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Project",
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxLength: 250,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxLength: 5000,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

notesSchema.index({ projectId: 1, createdAt: -1, _id: -1 });

export type INotes = InferSchemaType<typeof notesSchema>;

export const Notes = mongoose.model("Notes", notesSchema);
