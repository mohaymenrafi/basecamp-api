export const UserRolesEnum = {
  ADMIN: "admin",
  PROJECT: "project",
  MEMBER: "member",
} as const;

export const AvailableUserRole = Object.values(UserRolesEnum);

export const TaskStatusEnum = {
  TODO: "todo",
  IN_PROGRESS: "in_progress",
  DONE: "done",
} as const;

export const AvailableTaskStatuses = Object.values(TaskStatusEnum);
