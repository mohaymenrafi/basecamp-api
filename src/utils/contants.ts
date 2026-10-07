export const UserRolesEnum = {
  ADMIN: "admin",
  PROJECT: "project",
  MEMBER: "member",
} as const;

export const AvailableUserRole = Object.values(UserRolesEnum);
