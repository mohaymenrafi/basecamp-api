import mongoose, { Schema, Types, type Model } from "mongoose";

export const TASK_STATUS = {
  BACKLOG: "backlog",
  TODO: "todo",
  IN_PROGRESS: "in-progress",
  DONE: "done",
} as const;

export type TASK_STATUS = (typeof TASK_STATUS)[keyof typeof TASK_STATUS];

export interface ITask {
  projectId: Types.ObjectId;
  title: string;
  status: TASK_STATUS;
  assignedTo: Types.ObjectId | null;
  description: string;
  createdBy: Types.ObjectId;
}

type TaskModel = Model<ITask>;

const taskSchema = new Schema<ITask, TaskModel>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    title: {
      type: String,
      trim: true,
      maxLength: 250,
      required: [true, "Task title is required"],
    },
    status: {
      type: String,
      enum: Object.values(TASK_STATUS),
      default: TASK_STATUS.BACKLOG,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    description: {
      type: String,
      default: "",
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

taskSchema.index({ projectId: 1, status: 1 });
taskSchema.index({ projectId: 1, assignedTo: 1 });

export const Task = mongoose.model<ITask, TaskModel>("Task", taskSchema);
