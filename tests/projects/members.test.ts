import { beforeEach, describe, expect, it } from "vitest";
import type { Types } from "mongoose";
import {
  PROJECT_ROLE,
  ProjectMember,
} from "../../src/models/project-member.models.ts";
import { Task } from "../../src/models/tasks.models.ts";
import {
  addMember,
  createTask,
  createUser,
  createUserAndLogin,
  setupProjectWithRoles,
  type ProjectWithRoles,
} from "../helpers/factories.ts";

const API = "/api/v1/projects";

let ctx: ProjectWithRoles;
beforeEach(async () => {
  ctx = await setupProjectWithRoles();
});

// The member routes take the USER id. This reads that user's membership.
async function roleInDb(userId: Types.ObjectId | string) {
  const membership = await ProjectMember.findOne({
    projectId: ctx.project.id,
    userId,
  });
  return membership?.role ?? null;
}

// A second admin, so an admin has another admin to act on.
async function addSecondAdmin() {
  const admin2 = await createUserAndLogin();
  await addMember(
    ctx.owner.agent,
    ctx.project.id,
    admin2.user.email,
    PROJECT_ROLE.ADMIN,
  );
  return admin2;
}

describe("PUT /projects/:projectId/members/:userId", () => {
  it("an admin cannot demote the owner", async () => {
    const res = await ctx.admin.agent
      .put(`${API}/${ctx.project.id}/members/${ctx.owner.user._id}`)
      .send({ role: "member" });

    expect(res.status).toBe(403);
    expect(await roleInDb(ctx.owner.user._id)).toBe("owner");
  });

  it("an admin cannot change their own role", async () => {
    const res = await ctx.admin.agent
      .put(`${API}/${ctx.project.id}/members/${ctx.admin.user._id}`)
      .send({ role: "member" });

    expect(res.status).toBe(403);
    expect(await roleInDb(ctx.admin.user._id)).toBe("admin");
  });

  it("the owner cannot change their own role", async () => {
    // The "can't update the owner" check runs before the "own role" check.
    // Both are 403, so assert the status and the DB, not the message.
    const res = await ctx.owner.agent
      .put(`${API}/${ctx.project.id}/members/${ctx.owner.user._id}`)
      .send({ role: "admin" });

    expect(res.status).toBe(403);
    expect(await roleInDb(ctx.owner.user._id)).toBe("owner");
  });

  it.each(["owner", "admin"] as const)(
    "%s cannot promote someone to owner",
    async (role) => {
      const res = await ctx[role].agent
        .put(`${API}/${ctx.project.id}/members/${ctx.member.user._id}`)
        .send({ role: "owner" });

      expect(res.status).toBe(422);
      expect(res.body.code).toBe("VALIDATION_FAILED");
      expect(await roleInDb(ctx.member.user._id)).toBe("member");
    },
  );

  it("an admin can change another admin's role", async () => {
    const admin2 = await addSecondAdmin();

    const res = await ctx.admin.agent
      .put(`${API}/${ctx.project.id}/members/${admin2.user._id}`)
      .send({ role: "member" });

    expect(res.status).toBe(200);
    expect(await roleInDb(admin2.user._id)).toBe("member");
  });

  it("returns 404 for a user who is not in the project", async () => {
    const res = await ctx.owner.agent
      .put(`${API}/${ctx.project.id}/members/${ctx.stranger.user._id}`)
      .send({ role: "admin" });

    expect(res.status).toBe(404);
    // the stranger did not get a membership by accident
    expect(await roleInDb(ctx.stranger.user._id)).toBeNull();
  });
});

describe("DELETE /projects/:projectId/members/:userId", () => {
  it("an admin cannot remove the owner", async () => {
    const res = await ctx.admin.agent.delete(
      `${API}/${ctx.project.id}/members/${ctx.owner.user._id}`,
    );

    expect(res.status).toBe(403);
    expect(await roleInDb(ctx.owner.user._id)).toBe("owner");
  });

  it("the owner cannot remove themselves", async () => {
    const res = await ctx.owner.agent.delete(
      `${API}/${ctx.project.id}/members/${ctx.owner.user._id}`,
    );

    expect(res.status).toBe(403);
    expect(await roleInDb(ctx.owner.user._id)).toBe("owner");
  });

  it("an admin cannot remove themselves", async () => {
    const res = await ctx.admin.agent.delete(
      `${API}/${ctx.project.id}/members/${ctx.admin.user._id}`,
    );

    expect(res.status).toBe(403);
    expect(await roleInDb(ctx.admin.user._id)).toBe("admin");
  });

  it("an admin can remove another admin", async () => {
    const admin2 = await addSecondAdmin();

    const res = await ctx.admin.agent.delete(
      `${API}/${ctx.project.id}/members/${admin2.user._id}`,
    );

    expect(res.status).toBe(200);
    expect(await roleInDb(admin2.user._id)).toBeNull();
    // only that membership is gone: owner, admin and member are still there
    expect(
      await ProjectMember.countDocuments({ projectId: ctx.project.id }),
    ).toBe(3);
  });

  it("returns 404 for a user who is not in the project", async () => {
    const res = await ctx.owner.agent.delete(
      `${API}/${ctx.project.id}/members/${ctx.stranger.user._id}`,
    );

    expect(res.status).toBe(404);
    expect(
      await ProjectMember.countDocuments({ projectId: ctx.project.id }),
    ).toBe(3);
  });
});

describe("POST /projects/:projectId/members", () => {
  it("nobody can add a member as owner", async () => {
    const newUser = await createUser();

    const res = await ctx.owner.agent
      .post(`${API}/${ctx.project.id}/members`)
      .send({ email: newUser.email, role: "owner" });

    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(await roleInDb(newUser._id)).toBeNull();
  });
});

describe("removing a member", () => {
  it("unassigns their tasks and leaves other tasks alone", async () => {
    const memberId = String(ctx.member.user._id);
    const adminId = String(ctx.admin.user._id);
    const task1 = await createTask(ctx.owner.agent, ctx.project.id, {
      assignedTo: memberId,
    });
    const task2 = await createTask(ctx.owner.agent, ctx.project.id, {
      assignedTo: adminId,
    });

    const res = await ctx.owner.agent.delete(
      `${API}/${ctx.project.id}/members/${memberId}`,
    );

    expect(res.status).toBe(200);
    expect(await roleInDb(memberId)).toBeNull();

    // the removed member's task is unassigned
    const task1InDb = await Task.findById(task1.id);
    expect(task1InDb?.assignedTo).toBeNull();

    // the "leaves alone" half: a bug like
    // Task.updateMany({ projectId }, { assignedTo: null }) fails here
    const task2InDb = await Task.findById(task2.id);
    expect(String(task2InDb?.assignedTo)).toBe(adminId);
  });
});
