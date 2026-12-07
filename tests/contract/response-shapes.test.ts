// Response shapes the frontend PRD (section 7.4, 13.4) depends on.
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.ts";
import { emailQueue } from "../../src/queues/email.queue.ts";
import { Session } from "../../src/models/session.models.ts";
import { vi } from "vitest";
import {
  createProject,
  createUser,
  createUserAndLogin,
} from "../helpers/factories.ts";

const API = "/api/v1";
const objectIdString = /^[0-9a-f]{24}$/;

describe("project responses", () => {
  it("populate createdBy in list, detail, and update; detail sends role beside the project", async () => {
    const { agent, user } = await createUserAndLogin();
    const { id } = await createProject(agent);

    const list = await agent.get(`${API}/projects`);
    const detail = await agent.get(`${API}/projects/${id}`);
    const updated = await agent
      .patch(`${API}/projects/${id}`)
      .send({ description: "new" });

    const creator = expect.objectContaining({
      id: String(user._id),
      username: user.username,
    });
    expect(list.body.data.projects[0].createdBy).toEqual(creator);
    expect(list.body.data.projects[0].myRole).toBe("owner");
    expect(detail.body.data.project.createdBy).toEqual(creator);
    expect(detail.body.data.role).toBe("owner");
    expect(updated.body.data.project.createdBy).toEqual(creator);
  });
});

describe("GET /projects/:projectId/members", () => {
  it("sends the membership with the populated user", async () => {
    const { agent, user } = await createUserAndLogin();
    const { id } = await createProject(agent);

    const res = await agent.get(`${API}/projects/${id}/members`);
    const [member] = res.body.data.members;

    expect(member).toEqual(
      expect.objectContaining({
        id: expect.stringMatching(objectIdString),
        projectId: id,
        userId: String(user._id),
        role: "owner",
        createdAt: expect.any(String),
        user: expect.objectContaining({
          id: String(user._id),
          email: user.email,
        }),
      }),
    );
  });
});

describe("GET /projects/:projectId/notes", () => {
  it("leaves content out of list rows; the single note has it", async () => {
    const { agent } = await createUserAndLogin();
    const { id } = await createProject(agent);
    const created = await agent
      .post(`${API}/projects/${id}/notes`)
      .send({ title: "N", content: "first line" });

    const list = await agent.get(`${API}/projects/${id}/notes`);
    const one = await agent.get(
      `${API}/projects/${id}/notes/${created.body.data.note.id}`,
    );

    expect(list.body.data.notes[0]).not.toHaveProperty("content");
    expect(one.body.data.note.content).toBe("first line");
  });
});

describe("POST /users/reset-password/:resetToken", () => {
  it("ends every session of the user", async () => {
    const { agent, user } = await createUserAndLogin();
    await request(app)
      .post(`${API}/users/forgot-password`)
      .send({ email: user.email });
    const url = (
      vi.mocked(emailQueue.add).mock.calls.at(-1)?.[1] as {
        vars: { url: string };
      }
    ).vars.url;
    const token = url.split("/").pop();

    const res = await request(app)
      .post(`${API}/users/reset-password/${token}`)
      .send({ newPassword: "brand-new-pass" });

    expect(res.status).toBe(200);
    expect(await Session.countDocuments({ userId: user._id })).toBe(0);
    expect((await agent.get(`${API}/users/me`)).status).toBe(401);
  });
});

describe("POST /users/resend-email-verification", () => {
  it("gives the same 200 for unknown, unverified, and verified emails", async () => {
    const unverified = await createUser({ isEmailVerified: false });
    const verified = await createUser();
    const send = (email: string) =>
      request(app)
        .post(`${API}/users/resend-email-verification`)
        .send({ email });

    const results = await Promise.all([
      send("nobody@test.com"),
      send(unverified.email),
      send(verified.email),
    ]);

    const seen = results.map((r) => [r.status, r.body.message]);
    expect(new Set(seen.map((x) => JSON.stringify(x))).size).toBe(1);
    expect(results[0].status).toBe(200);
    // only the unverified user gets an email
    expect(emailQueue.add).toHaveBeenCalledOnce();
  });
});
