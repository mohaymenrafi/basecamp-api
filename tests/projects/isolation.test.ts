import { beforeEach, describe, expect, it } from "vitest";
import { Task } from "../../src/models/tasks.models.ts";
import { Subtask } from "../../src/models/subtask.models.ts";
import { Notes } from "../../src/models/notes.models.ts";
import {
  createNote,
  createProject,
  createSubtask,
  createTask,
  createUserAndLogin,
} from "../helpers/factories.ts";

const API = "/api/v1/projects";

describe("isolation: tasks", () => {
  let x: Awaited<ReturnType<typeof createUserAndLogin>>;
  let projectA: { id: string };
  let projectB: { id: string };
  let taskB: { id: string; title: string };

  beforeEach(async () => {
    x = await createUserAndLogin();
    projectA = await createProject(x.agent);
    const ownerB = await createUserAndLogin();
    projectB = await createProject(ownerB.agent);
    taskB = await createTask(ownerB.agent, projectB.id);
  });

  it("X cannot read B's task through B's URL", async () => {
    const res = await x.agent.get(`${API}/${projectB.id}/tasks/${taskB.id}`);
    expect(res.status).toBe(404);
  });
  it("X cannot read B's task through A's URL", async () => {
    const res = await x.agent.get(`${API}/${projectA.id}/tasks/${taskB.id}`);
    expect(res.status).toBe(404);
  });
  it("X cannot update B's task through A's URL", async () => {
    const res = await x.agent
      .patch(`${API}/${projectA.id}/tasks/${taskB.id}`)
      .send({ title: "hacked" });

    expect(res.status).toBe(404);
    const inDb = await Task.findById(taskB.id);
    expect(inDb?.title).toBe(taskB.title);
  });

  it("X cannot delete B's task through A's URL", async () => {
    const res = await x.agent.delete(`${API}/${projectA.id}/tasks/${taskB.id}`);

    expect(res.status).toBe(404);
    expect(await Task.exists({ _id: taskB.id })).toBeTruthy();
  });

  it("X cannot bulk-delete B's task through A's URL", async () => {
    const res = await x.agent
      .delete(`${API}/${projectA.id}/tasks`)
      .send({ taskIds: [taskB.id] });

    expect(res.status).toBe(404);
    expect(await Task.exists({ _id: taskB.id })).toBeTruthy();
  });
});

describe("isolation: subtasks", () => {
  let x: Awaited<ReturnType<typeof createUserAndLogin>>;
  let projectA: { id: string };
  let projectB: { id: string };
  let taskA: { id: string; title: string };
  let taskB: { id: string; title: string };
  let subtaskB: { id: string; title: string };

  beforeEach(async () => {
    // X OWNS project A and has a task there, so every role check passes in A
    x = await createUserAndLogin();
    projectA = await createProject(x.agent);
    taskA = await createTask(x.agent, projectA.id);

    // someone else owns project B, which has task T with subtask S
    const ownerB = await createUserAndLogin();
    projectB = await createProject(ownerB.agent);
    taskB = await createTask(ownerB.agent, projectB.id);
    subtaskB = await createSubtask(ownerB.agent, projectB.id, taskB.id);
  });

  // Attack 1: B's task id under A's project (the task-belongs-to-project check)
  describe("B's task id under A's URL", () => {
    it("X cannot list B's subtasks", async () => {
      const res = await x.agent.get(
        `${API}/${projectA.id}/tasks/${taskB.id}/subtasks`,
      );
      expect(res.status).toBe(404);
    });

    it("X cannot create a subtask on B's task", async () => {
      const res = await x.agent
        .post(`${API}/${projectA.id}/tasks/${taskB.id}/subtasks`)
        .send({ title: "planted" });

      expect(res.status).toBe(404);
      expect(await Subtask.countDocuments({ taskId: taskB.id })).toBe(1);
    });

    it("X cannot read B's subtask", async () => {
      const res = await x.agent.get(
        `${API}/${projectA.id}/tasks/${taskB.id}/subtasks/${subtaskB.id}`,
      );
      expect(res.status).toBe(404);
    });
  });

  // Attack 2: A's own task, but B's subtask id (the subtask-belongs-to-task check)
  describe("A's own task, B's subtask id", () => {
    it("X cannot read B's subtask", async () => {
      const res = await x.agent.get(
        `${API}/${projectA.id}/tasks/${taskA.id}/subtasks/${subtaskB.id}`,
      );
      expect(res.status).toBe(404);
    });

    it("X cannot update B's subtask", async () => {
      const res = await x.agent
        .patch(
          `${API}/${projectA.id}/tasks/${taskA.id}/subtasks/${subtaskB.id}`,
        )
        .send({ title: "hacked" });

      expect(res.status).toBe(404);
      const inDb = await Subtask.findById(subtaskB.id);
      expect(inDb?.title).toBe(subtaskB.title);
    });

    it("X cannot delete B's subtask", async () => {
      const res = await x.agent.delete(
        `${API}/${projectA.id}/tasks/${taskA.id}/subtasks/${subtaskB.id}`,
      );

      expect(res.status).toBe(404);
      expect(await Subtask.exists({ _id: subtaskB.id })).toBeTruthy();
    });

    it("X cannot bulk-delete B's subtask", async () => {
      const res = await x.agent
        .delete(`${API}/${projectA.id}/tasks/${taskA.id}/subtasks`)
        .send({ subtaskIds: [subtaskB.id] });

      expect(res.status).toBe(404);
      expect(await Subtask.exists({ _id: subtaskB.id })).toBeTruthy();
    });
  });
});

describe("isolation: notes", () => {
  let x: Awaited<ReturnType<typeof createUserAndLogin>>;
  let projectA: { id: string };
  let projectB: { id: string };
  let noteB: { id: string; title: string };

  beforeEach(async () => {
    x = await createUserAndLogin();
    projectA = await createProject(x.agent);

    const ownerB = await createUserAndLogin();
    projectB = await createProject(ownerB.agent);
    noteB = await createNote(ownerB.agent, projectB.id);
  });

  it("X cannot read B's note through B's URL", async () => {
    const res = await x.agent.get(`${API}/${projectB.id}/notes/${noteB.id}`);
    expect(res.status).toBe(404);
  });

  it("X cannot read B's note through A's URL", async () => {
    const res = await x.agent.get(`${API}/${projectA.id}/notes/${noteB.id}`);
    expect(res.status).toBe(404);
  });

  it("X cannot update B's note through A's URL", async () => {
    const res = await x.agent
      .patch(`${API}/${projectA.id}/notes/${noteB.id}`)
      .send({ title: "hacked" });

    expect(res.status).toBe(404);
    const inDb = await Notes.findById(noteB.id);
    expect(inDb?.title).toBe(noteB.title);
  });

  it("X cannot delete B's note through A's URL", async () => {
    const res = await x.agent.delete(`${API}/${projectA.id}/notes/${noteB.id}`);

    expect(res.status).toBe(404);
    expect(await Notes.exists({ _id: noteB.id })).toBeTruthy();
  });

  it("X cannot bulk-delete B's note through A's URL", async () => {
    const res = await x.agent
      .delete(`${API}/${projectA.id}/notes`)
      .send({ noteIds: [noteB.id] });

    expect(res.status).toBe(404);
    expect(await Notes.exists({ _id: noteB.id })).toBeTruthy();
  });
});

describe("isolation: lists", () => {
  let x: Awaited<ReturnType<typeof createUserAndLogin>>;
  let projectA: { id: string };
  let projectB: { id: string };
  let taskA: { id: string };
  let taskB: { id: string };
  let noteA: { id: string };
  let noteB: { id: string };

  beforeEach(async () => {
    x = await createUserAndLogin();
    projectA = await createProject(x.agent);
    taskA = await createTask(x.agent, projectA.id);
    noteA = await createNote(x.agent, projectA.id);

    const ownerB = await createUserAndLogin();
    projectB = await createProject(ownerB.agent);
    taskB = await createTask(ownerB.agent, projectB.id);
    noteB = await createNote(ownerB.agent, projectB.id);
  });

  // Each test also checks that A's own item IS in the list. Without that,
  // an endpoint that always returns [] would pass the "not.toContain" check.

  it("GET /projects lists A but not B", async () => {
    const res = await x.agent.get(API);

    expect(res.status).toBe(200);
    const ids = res.body.data.projects.map((p: { id: string }) => p.id);
    expect(ids).toContain(projectA.id);
    expect(ids).not.toContain(projectB.id);
  });

  it("GET /projects/A/tasks lists A's task but not B's", async () => {
    const res = await x.agent.get(`${API}/${projectA.id}/tasks`);

    expect(res.status).toBe(200);
    const ids = res.body.data.tasks.map((t: { id: string }) => t.id);
    expect(ids).toContain(taskA.id);
    expect(ids).not.toContain(taskB.id);
  });

  it("GET /projects/A/notes lists A's note but not B's", async () => {
    const res = await x.agent.get(`${API}/${projectA.id}/notes`);

    expect(res.status).toBe(200);
    const ids = res.body.data.notes.map((n: { id: string }) => n.id);
    expect(ids).toContain(noteA.id);
    expect(ids).not.toContain(noteB.id);
  });
});
