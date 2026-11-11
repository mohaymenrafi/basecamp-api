import request from "supertest";
import { User } from "../../src/models/user.models.ts";
import app from "../../src/app.ts";
import { PROJECT_ROLE } from "../../src/models/project-member.models.ts";

export const DEFAULT_PASSWORD = "password123";
let counter = 0;

type UserOverrides = Partial<{
  username: string;
  email: string;
  password: string;
  isEmailVerified: boolean;
}>;

export async function createUser(overrides: UserOverrides = {}) {
  counter++;
  return User.create({
    username: `user${counter}`,
    email: `user${counter}@test.com`,
    password: DEFAULT_PASSWORD,
    isEmailVerified: true,
    ...overrides,
  });
}

export async function login(email: string, password = DEFAULT_PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/users/login").send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Login failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return {
    agent,
    accessToken: res.body.data.accessToken,
    refreshToken: res.body.data.refreshToken,
  };
}

export async function createUserAndLogin(overrides: UserOverrides = {}) {
  const user = await createUser(overrides);
  const session = await login(user.email, overrides.password);
  return { user, ...session };
}

type Agent = ReturnType<typeof request.agent>;

export async function createProject(
  agent: Agent,
  name = `Project ${++counter}`,
) {
  const res = await agent.post("/api/v1/projects").send({ name });
  if (res.status !== 201) {
    throw new Error(
      `createProject failed: ${res.status} ${JSON.stringify(res.body)}`,
    );
  }
  return res.body.data as { id: string; name: string };
}

type AddableRole = typeof PROJECT_ROLE.ADMIN | typeof PROJECT_ROLE.MEMBER;

export async function addMember(
  ownerAgent: Agent,
  projectId: string,
  email: string,
  role: AddableRole = PROJECT_ROLE.MEMBER,
) {
  const res = await ownerAgent
    .post(`/api/v1/projects/${projectId}/members`)
    .send({
      email,
      role,
    });
  if (res.status !== 201) {
    throw new Error(
      `addMember failed: ${res.status} ${JSON.stringify(res.body)}`,
    );
  }

  return res.body.data;
}

export async function createTask(
  agent: Agent,
  projectId: string,
  body: Record<string, unknown> = {},
) {
  const res = await agent.post(`/api/v1/projects/${projectId}/tasks`).send({
    title: `Task ${++counter}`,
    ...body,
  });
  if (res.status !== 201) {
    throw new Error(
      `createTask failed: ${res.status} ${JSON.stringify(res.body)}`,
    );
  }

  return res.body.data.task as { id: string; title: string };
}

export async function createSubtask(
  agent: Agent,
  projectId: string,
  taskId: string,
) {
  const res = await agent
    .post(`/api/v1/projects/${projectId}/tasks/${taskId}/subtasks`)
    .send({ title: `Subtask ${++counter}` });

  if (res.status !== 201) {
    throw new Error(
      `createSubtask failed ${res.status} ${JSON.stringify(res.body)}`,
    );
  }

  return res.body.data.subtask as { id: string; title: string };
}

export async function createNote(agent: Agent, projectId: string) {
  const res = await agent
    .post(`/api/v1/projects/${projectId}/notes`)
    .send({ title: `Note ${++counter}`, content: "some content" });

  if (res.status !== 201) {
    throw new Error(
      `createNote failed: ${res.status} ${JSON.stringify(res.body)}`,
    );
  }
  return res.body.data.note as { id: string; title: string };
}

export async function setupProjectWithRoles() {
  const owner = await createUserAndLogin();
  const admin = await createUserAndLogin();
  const member = await createUserAndLogin();
  const stranger = await createUserAndLogin();

  const project = await createProject(owner.agent);

  await addMember(
    owner.agent,
    project.id,
    admin.user.email,
    PROJECT_ROLE.ADMIN,
  );
  await addMember(
    owner.agent,
    project.id,
    member.user.email,
    PROJECT_ROLE.MEMBER,
  );

  return { project, owner, admin, member, stranger };
}

export type ProjectWithRoles = Awaited<
  ReturnType<typeof setupProjectWithRoles>
>;
export type Role = "owner" | "admin" | "member" | "stranger";
