import mongoose, { Schema, type Model, type Types } from "mongoose";

export const PROJECT_ROLE = {
  OWNER: "owner",
  ADMIN: "admin",
  MEMBER: "member",
} as const;
export type PROJECT_ROLE = (typeof PROJECT_ROLE)[keyof typeof PROJECT_ROLE];

export interface IProjectMember {
  projectId: Types.ObjectId;
  userId: Types.ObjectId;
  role: PROJECT_ROLE;
}

type ProjectMemberModel = Model<IProjectMember>;

const projectMemberSchema = new Schema<IProjectMember, ProjectMemberModel>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      required: [true, "Project id is required"],
      ref: "Project",
    },
    userId: {
      type: Schema.Types.ObjectId,
      required: [true, "User id is required"],
      ref: "User",
    },
    role: {
      type: String,
      required: [true, "Role is required"],
      enum: Object.values(PROJECT_ROLE),
      default: PROJECT_ROLE.MEMBER,
    },
  },
  {
    timestamps: true,
  },
);

projectMemberSchema.index({ projectId: 1, userId: 1 }, { unique: true });
projectMemberSchema.index({ userId: 1 });

export const ProjectMember = mongoose.model<IProjectMember, ProjectMemberModel>(
  "Project_Member",
  projectMemberSchema,
);
