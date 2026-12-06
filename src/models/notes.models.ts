import mongoose, { Model, Schema, type Types } from "mongoose";

export interface INotes {
  projectId: Types.ObjectId;
  title: string;
  content: string;
  createdBy: Types.ObjectId;
}

type NotesModel = Model<INotes>;

const notesSchema = new Schema<INotes, NotesModel>(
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

export const Notes = mongoose.model<INotes, NotesModel>("Notes", notesSchema);
