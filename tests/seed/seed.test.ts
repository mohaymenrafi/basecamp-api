import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.ts";
import { Project } from "../../src/models/project.models.ts";
import { Task, TASK_STATUS } from "../../src/models/tasks.models.ts";
import { User } from "../../src/models/user.models.ts";
import { DEMO_USER, seedDatabase } from "../../scripts/seed.ts";
import { createUser } from "../helpers/factories.ts";

const API = "/api/v1";

describe("seedDatabase", () => {
  it("the demo user can log in with the public password", async () => {
    await seedDatabase();

    const res = await request(app)
      .post(`${API}/users/login`)
      .send({ username: DEMO_USER.username, password: DEMO_USER.password });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(DEMO_USER.email);
    expect(res.body.data.user.isEmailVerified).toBe(true);
  });

  it("can run twice and ends with the same data", async () => {
    const first = await seedDatabase();
    const second = await seedDatabase();

    expect(second).toEqual(first);
    expect(await User.countDocuments()).toBe(first.users);
    expect(await Project.countDocuments()).toBe(first.projects);
    expect(await Task.countDocuments()).toBe(first.tasks);
  });

  // The frontend board shows one column per status, so the demo project
  // needs a task in each of them.
  it("gives the demo user a project with a task in every status", async () => {
    await seedDatabase();

    const agent = request.agent(app);
    const login = await agent
      .post(`${API}/users/login`)
      .send({ username: DEMO_USER.username, password: DEMO_USER.password });
    expect(login.status).toBe(200);

    const projects = await agent.get(`${API}/projects?limit=100`);
    expect(projects.status).toBe(200);
    const demo = projects.body.data.projects.find(
      (p: { name: string }) => p.name === "Website Redesign",
    );
    expect(demo).toBeDefined();

    const tasks = await agent.get(`${API}/projects/${demo.id}/tasks?limit=100`);
    expect(tasks.status).toBe(200);
    const statuses = new Set(
      tasks.body.data.tasks.map((t: { status: string }) => t.status),
    );

    expect([...statuses].sort()).toEqual(Object.values(TASK_STATUS).sort());
  });

  // The "scoped" promise from Part 1.9: the seed only deletes @seed.test
  // users. If clearPreviousSeed matched {}, a seed on a shared DB would
  // delete real users.
  it("does not touch users outside @seed.test", async () => {
    const real = await createUser({ email: "real.person@example.com" });

    await seedDatabase();

    expect(await User.exists({ _id: real._id })).toBeTruthy();
  });
});
