import { beforeEach, describe, expect, it } from "vitest";
import { Project } from "../../src/models/project.models.ts";
import { ProjectMember } from "../../src/models/project-member.models.ts";
import { Task } from "../../src/models/tasks.models.ts";
import { Subtask } from "../../src/models/subtask.models.ts";
import { Notes } from "../../src/models/notes.models.ts";
import { User } from "../../src/models/user.models.ts";
import {
  createNote,
  createProject,
  createSubtask,
  createTask,
  setupProjectWithRoles,
  type ProjectWithRoles,
} from "../helpers/factories.ts";

const API = "/api/v1/projects";

// How many of each child a project has in the DB.
async function countChildren(projectId: string) {
  return {
    tasks: await Task.countDocuments({ projectId }),
    subtasks: await Subtask.countDocuments({ projectId }),
    notes: await Notes.countDocuments({ projectId }),
    members: await ProjectMember.countDocuments({ projectId }),
  };
}

describe("DELETE /projects/:projectId cascade", () => {
  let ctx: ProjectWithRoles;
  let otherProject: { id: string };

  beforeEach(async () => {
    ctx = await setupProjectWithRoles();

    // the project to delete: 1 task, 1 subtask, 1 note, 3 memberships
    const task = await createTask(ctx.owner.agent, ctx.project.id);
    await createSubtask(ctx.owner.agent, ctx.project.id, task.id);
    await createNote(ctx.owner.agent, ctx.project.id);

    // a SECOND project, owned by the stranger, with the same children
    otherProject = await createProject(ctx.stranger.agent);
    const otherTask = await createTask(ctx.stranger.agent, otherProject.id);
    await createSubtask(ctx.stranger.agent, otherProject.id, otherTask.id);
    await createNote(ctx.stranger.agent, otherProject.id);
  });

  it("starts with the data in place", async () => {
    // Guards the Arrange step: if a helper silently created nothing,
    // the "count is 0" checks below would pass for the wrong reason.
    expect(await countChildren(ctx.project.id)).toEqual({
      tasks: 1,
      subtasks: 1,
      notes: 1,
      members: 3,
    });
  });

  it("deletes the project's tasks, subtasks, notes and members", async () => {
    const res = await ctx.owner.agent.delete(`${API}/${ctx.project.id}`);

    expect(res.status).toBe(200);
    expect(await Project.exists({ _id: ctx.project.id })).toBeNull();
    expect(await countChildren(ctx.project.id)).toEqual({
      tasks: 0,
      subtasks: 0,
      notes: 0,
      members: 0,
    });
  });

  it("leaves other projects and the users alone", async () => {
    const res = await ctx.owner.agent.delete(`${API}/${ctx.project.id}`);

    expect(res.status).toBe(200);

    // "count is 0" above also passes if the code deletes EVERY task in the DB.
    // This is the half that catches that bug.
    expect(await Project.exists({ _id: otherProject.id })).toBeTruthy();
    expect(await countChildren(otherProject.id)).toEqual({
      tasks: 1,
      subtasks: 1,
      notes: 1,
      members: 1,
    });

    // removing memberships must not remove the user accounts
    expect(await User.countDocuments()).toBe(4);
  });

  it("the project is gone for its former members too", async () => {
    await ctx.owner.agent.delete(`${API}/${ctx.project.id}`);

    const res = await ctx.admin.agent.get(`${API}/${ctx.project.id}`);
    expect(res.status).toBe(404);
  });
});
