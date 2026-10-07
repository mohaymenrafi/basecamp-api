import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface ISubtask {
  taskId: Types.ObjectId;
  projectId: Types.ObjectId;
  title: string;
  isCompleted: boolean;
  createdBy: Types.ObjectId;
}

type SubtaskModel = Model<ISubtask>;

const subtaskSchema = new Schema<ISubtask, SubtaskModel>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Task",
    },
    projectId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Project",
    },
    title: {
      type: String,
      trim: true,
      required: true,
      maxLength: 250,
    },
    isCompleted: {
      type: Boolean,
      required: true,
      default: false,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

subtaskSchema.index({ taskId: 1, projectId: 1, createdAt: 1 });

export const Subtask = mongoose.model<ISubtask, SubtaskModel>(
  "Subtask",
  subtaskSchema,
);
