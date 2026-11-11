import { beforeEach, it, expect, describe } from "vitest";
import {
  createNote,
  createSubtask,
  createTask,
  createUser,
  setupProjectWithRoles,
  type ProjectWithRoles,
  type Role,
} from "../helpers/factories.ts";
import { Project } from "../../src/models/project.models.ts";
import { ProjectMember } from "../../src/models/project-member.models.ts";
import { Task } from "../../src/models/tasks.models.ts";
import { Subtask } from "../../src/models/subtask.models.ts";
import { Notes } from "../../src/models/notes.models.ts";

const API = "/api/v1/projects";
let ctx: ProjectWithRoles;

beforeEach(async () => {
  ctx = await setupProjectWithRoles();
});

describe("PATCH /projects/:projectId (owner only)", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 403],
    ["member", 403],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const res = await ctx[role].agent
      .patch(`${API}/${ctx.project.id}`)
      .send({ description: "changed" });

    expect(res.status).toBe(expected);

    const inDb = await Project.findById(ctx.project.id);
    expect(inDb?.description).toBe(expected === 200 ? "changed" : "");
  });
});

describe("GET /projects/:id", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const res = await ctx[role].agent.get(`${API}/${ctx.project.id}`);
    expect(res.status).toBe(expected);
  });
});

describe("GET /projects/:id/members", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const res = await ctx[role].agent.get(`${API}/${ctx.project.id}/members`);
    expect(res.status).toBe(expected);
  });
});

describe("DELETE /projects/:id", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 403],
    ["member", 403],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const res = await ctx[role].agent.delete(`${API}/${ctx.project.id}`);
    expect(res.status).toBe(expected);

    const inDb = await Project.exists({ _id: ctx.project.id });
    if (expected === 200) expect(inDb).toBeNull();
    else expect(inDb).not.toBeNull();
  });
});

describe("POST /projects/:id/members", () => {
  it.each<[Role, number]>([
    ["owner", 201],
    ["admin", 201],
    ["member", 403],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const newUser = await createUser();

    const res = await ctx[role].agent
      .post(`${API}/${ctx.project.id}/members`)
      .send({
        email: newUser.email,
        role: "member",
      });

    expect(res.status).toBe(expected);

    const inDb = await ProjectMember.exists({
      userId: newUser._id,
      projectId: ctx.project.id,
    });
    if (expected === 201) expect(inDb).not.toBeNull();
    else expect(inDb).toBeNull();
  });
});

describe("PUT /projects/:id/members/:memberUserId with { role: 'admin' }", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const targetId = ctx.member.user._id;
    const res = await ctx[role].agent
      .put(`${API}/${ctx.project.id}/members/${targetId}`)
      .send({ role: "admin" });
    expect(res.status).toBe(expected);

    const inDb = await ProjectMember.findOne({
      projectId: ctx.project.id,
      userId: targetId,
    });
    expect(inDb?.role).toBe(expected === 200 ? "admin" : "member");
  });
});

it("a member cannot change another members's role", async () => {
  const res = await ctx.member.agent
    .put(`${API}/${ctx.project.id}/members/${ctx.admin.user._id}`)
    .send({ role: "member" });

  expect(res.status).toBe(403);
  const inDb = await ProjectMember.findOne({
    projectId: ctx.project.id,
    userId: ctx.admin.user._id,
  });
  expect(inDb?.role).toBe("admin");
});

describe("DELETE /projects/:id/members/:memberUserId", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const targetId = ctx.member.user._id;
    const res = await ctx[role].agent.delete(
      `${API}/${ctx.project.id}/members/${targetId}`,
    );
    expect(res.status).toBe(expected);
    const inDb = await ProjectMember.exists({
      projectId: ctx.project.id,
      userId: targetId,
    });
    expected === 200 ? expect(inDb).toBeNull() : expect(inDb).not.toBeNull();
  });
});

it("a member cannot remove another member", async () => {
  const res = await ctx.member.agent.delete(
    `${API}/${ctx.project.id}/members/${ctx.admin.user._id}`,
  );

  expect(res.status).toBe(403);
  const inDb = await ProjectMember.exists({
    projectId: ctx.project.id,
    userId: ctx.admin.user._id,
  });
  expect(inDb).not.toBeNull();
});

describe("POST /projects/:id/tasks with { title: 'T' }", () => {
  it.each<[Role, number]>([
    ["owner", 201],
    ["admin", 201],
    ["member", 201],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const res = await ctx[role].agent
      .post(`${API}/${ctx.project.id}/tasks`)
      .send({ title: "T" });

    expect(res.status).toBe(expected);

    const count = await Task.countDocuments({ projectId: ctx.project.id });
    expect(count).toBe(expected === 201 ? 1 : 0);
  });
});

describe("PATCH /projects/:id/tasks/:taskId with { title: 'new' }", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const task = await createTask(ctx.owner.agent, ctx.project.id);
    const res = await ctx[role].agent
      .patch(`${API}/${ctx.project.id}/tasks/${task.id}`)
      .send({ title: "new" });

    expect(res.status).toBe(expected);

    const inDb = await Task.findById(task.id);
    expect(inDb?.title).toBe(expected === 200 ? "new" : task.title);
  });
});

describe("DELETE /projects/:id/tasks/:taskId", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 403],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const task = await createTask(ctx.owner.agent, ctx.project.id);
    const res = await ctx[role].agent.delete(
      `${API}/${ctx.project.id}/tasks/${task.id}`,
    );

    expect(res.status).toBe(expected);

    const count = await Task.countDocuments({ projectId: ctx.project.id });
    expect(count).toBe(expected === 200 ? 0 : 1);
  });
});

describe("DELETE /projects/:id/tasks (bulk)", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 403],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const task = await createTask(ctx.owner.agent, ctx.project.id);
    const res = await ctx[role].agent
      .delete(`${API}/${ctx.project.id}/tasks`)
      .send({ taskIds: [task.id] });

    expect(res.status).toBe(expected);

    const inDb = await Task.exists({ _id: task.id });
    if (expected === 200) expect(inDb).toBeNull();
    else expect(inDb).not.toBeNull();
  });
});

describe("POST /projects/:id/tasks/:taskId/subtasks", () => {
  it.each<[Role, number]>([
    ["owner", 201],
    ["admin", 201],
    ["member", 201],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const task = await createTask(ctx.owner.agent, ctx.project.id);
    const res = await ctx[role].agent
      .post(`${API}/${ctx.project.id}/tasks/${task.id}/subtasks`)
      .send({ title: "S" });

    expect(res.status).toBe(expected);

    const count = await Subtask.countDocuments({ taskId: task.id });
    expect(count).toBe(expected === 201 ? 1 : 0);
  });
});

describe("PATCH /projects/:id/tasks/:taskId/subtasks/:subtaskId", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const task = await createTask(ctx.owner.agent, ctx.project.id);
    const subtask = await createSubtask(
      ctx.owner.agent,
      ctx.project.id,
      task.id,
    );
    const res = await ctx[role].agent
      .patch(
        `${API}/${ctx.project.id}/tasks/${task.id}/subtasks/${subtask.id}`,
      )
      .send({ title: "new" });

    expect(res.status).toBe(expected);

    const inDb = await Subtask.findById(subtask.id);
    expect(inDb?.title).toBe(expected === 200 ? "new" : subtask.title);
  });
});

describe("DELETE /projects/:id/tasks/:taskId/subtasks/:subtaskId", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const task = await createTask(ctx.owner.agent, ctx.project.id);
    const subtask = await createSubtask(
      ctx.owner.agent,
      ctx.project.id,
      task.id,
    );
    const res = await ctx[role].agent.delete(
      `${API}/${ctx.project.id}/tasks/${task.id}/subtasks/${subtask.id}`,
    );

    expect(res.status).toBe(expected);

    const inDb = await Subtask.exists({ _id: subtask.id });
    if (expected === 200) expect(inDb).toBeNull();
    else expect(inDb).not.toBeNull();
  });
});

describe("POST /projects/:id/notes", () => {
  it.each<[Role, number]>([
    ["owner", 201],
    ["admin", 201],
    ["member", 201],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const res = await ctx[role].agent
      .post(`${API}/${ctx.project.id}/notes`)
      .send({ title: "N", content: "some content" });

    expect(res.status).toBe(expected);

    const count = await Notes.countDocuments({ projectId: ctx.project.id });
    expect(count).toBe(expected === 201 ? 1 : 0);
  });
});

describe("PATCH /projects/:id/notes/:noteId", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 200],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const note = await createNote(ctx.owner.agent, ctx.project.id);
    const res = await ctx[role].agent
      .patch(`${API}/${ctx.project.id}/notes/${note.id}`)
      .send({ title: "new" });

    expect(res.status).toBe(expected);

    const inDb = await Notes.findById(note.id);
    expect(inDb?.title).toBe(expected === 200 ? "new" : note.title);
  });
});

describe("DELETE /projects/:id/notes/:noteId", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 403],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const note = await createNote(ctx.owner.agent, ctx.project.id);
    const res = await ctx[role].agent.delete(
      `${API}/${ctx.project.id}/notes/${note.id}`,
    );

    expect(res.status).toBe(expected);

    const inDb = await Notes.exists({ _id: note.id });
    if (expected === 200) expect(inDb).toBeNull();
    else expect(inDb).not.toBeNull();
  });
});

describe("DELETE /projects/:id/notes (bulk)", () => {
  it.each<[Role, number]>([
    ["owner", 200],
    ["admin", 200],
    ["member", 403],
    ["stranger", 404],
  ])("%s gets %i", async (role, expected) => {
    const note = await createNote(ctx.owner.agent, ctx.project.id);
    const res = await ctx[role].agent
      .delete(`${API}/${ctx.project.id}/notes`)
      .send({ noteIds: [note.id] });

    expect(res.status).toBe(expected);

    const inDb = await Notes.exists({ _id: note.id });
    if (expected === 200) expect(inDb).toBeNull();
    else expect(inDb).not.toBeNull();
  });
});
