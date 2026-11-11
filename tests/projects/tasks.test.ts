import { beforeEach, describe, expect, it } from "vitest";
import { Task } from "../../src/models/tasks.models.ts";
import {
  createProject,
  createTask,
  setupProjectWithRoles,
  type ProjectWithRoles,
} from "../helpers/factories.ts";

const API = "/api/v1/projects";

let ctx: ProjectWithRoles;
beforeEach(async () => {
  ctx = await setupProjectWithRoles();
});

describe("task assignee", () => {
  describe("on create", () => {
    it("can assign a task to a project member", async () => {
      const memberId = String(ctx.member.user._id);

      const res = await ctx.owner.agent
        .post(`${API}/${ctx.project.id}/tasks`)
        .send({ title: "Assigned", assignedTo: memberId });

      expect(res.status).toBe(201);
      expect(res.body.data.task.assignedTo.id).toBe(memberId);
      const inDb = await Task.findById(res.body.data.task.id);
      expect(String(inDb?.assignedTo)).toBe(memberId);
    });

    it("cannot assign a task to a non-member", async () => {
      const res = await ctx.owner.agent
        .post(`${API}/${ctx.project.id}/tasks`)
        .send({ title: "Assigned", assignedTo: String(ctx.stranger.user._id) });

      // 400 from the controller, not 422 from the validator
      expect(res.status).toBe(400);
      expect(
        await Task.countDocuments({ projectId: ctx.project.id }),
      ).toBe(0);
    });

    it("cannot assign a task to a member of a different project", async () => {
      // The stranger is the OWNER of another project. A membership check
      // that forgot to filter by projectId would let this through.
      await createProject(ctx.stranger.agent);

      const res = await ctx.owner.agent
        .post(`${API}/${ctx.project.id}/tasks`)
        .send({ title: "Assigned", assignedTo: String(ctx.stranger.user._id) });

      expect(res.status).toBe(400);
      expect(
        await Task.countDocuments({ projectId: ctx.project.id }),
      ).toBe(0);
    });
  });

  describe("on update", () => {
    it("can reassign a task to a project member", async () => {
      const task = await createTask(ctx.owner.agent, ctx.project.id);
      const memberId = String(ctx.member.user._id);

      const res = await ctx.owner.agent
        .patch(`${API}/${ctx.project.id}/tasks/${task.id}`)
        .send({ assignedTo: memberId });

      expect(res.status).toBe(200);
      const inDb = await Task.findById(task.id);
      expect(String(inDb?.assignedTo)).toBe(memberId);
    });

    it("rejects a non-member", async () => {
      const memberId = String(ctx.member.user._id);
      const task = await createTask(ctx.owner.agent, ctx.project.id, {
        assignedTo: memberId,
      });

      const res = await ctx.owner.agent
        .patch(`${API}/${ctx.project.id}/tasks/${task.id}`)
        .send({ assignedTo: String(ctx.stranger.user._id) });

      expect(res.status).toBe(400);
      const inDb = await Task.findById(task.id);
      expect(String(inDb?.assignedTo)).toBe(memberId); // unchanged
    });

    it("unassigns with null", async () => {
      const task = await createTask(ctx.owner.agent, ctx.project.id, {
        assignedTo: String(ctx.member.user._id),
      });

      const res = await ctx.owner.agent
        .patch(`${API}/${ctx.project.id}/tasks/${task.id}`)
        .send({ assignedTo: null });

      expect(res.status).toBe(200);
      expect(res.body.data.task.assignedTo).toBeNull();
      const inDb = await Task.findById(task.id);
      expect(inDb?.assignedTo).toBeNull();
    });
  });
});
