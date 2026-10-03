import type { Model } from "mongoose";
import mongoose, { Schema, Types } from "mongoose";

export interface IProject {
  name: string;
  description?: string;
  createdBy: Types.ObjectId;
}

type ProjectModel = Model<IProject>;

const projectSchema = new Schema<IProject, ProjectModel>(
  {
    name: {
      type: String,
      required: [true, "Project name is required"],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      required: [true, "Project creator is required"],
      ref: "User",
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

projectSchema.index(
  {
    createdBy: 1,
    name: 1,
  },
  { unique: true },
);

export const Project = mongoose.model<IProject, ProjectModel>(
  "Project",
  projectSchema,
);
