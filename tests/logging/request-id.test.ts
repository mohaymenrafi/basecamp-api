import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../../src/app.ts";
import { createProject, createUserAndLogin } from "../helpers/factories.ts";
import { Project } from "../../src/models/project.models.ts";
import { emailQueue } from "../../src/queues/email.queue.ts";
import { getLogger } from "../../src/utils/request-context.ts";

const logs = vi.hoisted(() => [] as Record<string, any>[]);

vi.mock("../../src/utils/logger.ts", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../src/utils/logger.ts")>();
  const { pino } = await import("pino");
  return {
    ...original,
    logger: pino(
      { ...original.loggerOptions, level: "info" },
      { write: (line: string) => logs.push(JSON.parse(line)) },
    ),
  };
});

beforeEach(() => {
  logs.length = 0;
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function linesFor(requestId: string) {
  return logs.filter((line) => line.reqId === requestId);
}

describe("X-Request-Id header", () => {
  it("generates a UUID when the client sends none", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.headers["x-request-id"]).toMatch(UUID);
  });

  it("gives two requests two different ids", async () => {
    const a = await request(app).get("/api/v1/does-not-exist");
    const b = await request(app).get("/api/v1/does-not-exist");
    expect(a.headers["x-request-id"]).not.toBe(b.headers["x-request-id"]);
  });

  it("keeps a valid id from the client", async () => {
    const res = await request(app)
      .get("/api/v1/does-not-exist")
      .set("X-Request-Id", "frontend-abc-123");

    expect(res.headers["x-request-id"]).toBe("frontend-abc-123");
    // the log line uses the client's id too, not only the header
    expect(linesFor("frontend-abc-123")).toHaveLength(1);
  });

  // supertest can't send a newline in a header (HTTP forbids it), so that case
  // isn't covered here.
  it.each([
    ["has spaces", "bad id with spaces"],
    ["is too long", "a".repeat(129)],
    ["has JSON characters", '{"level":60}'],
  ])("replaces an id that %s", async (_name, badId) => {
    const res = await request(app)
      .get("/api/v1/does-not-exist")
      .set("X-Request-Id", badId);

    expect(res.headers["x-request-id"]).toMatch(UUID);
    // the bad value must never reach the logs as an id
    expect(linesFor(badId)).toHaveLength(0);
  });
});

describe("request log line", () => {
  it("has the same reqId as the response header", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    const id = res.headers["x-request-id"];

    const [line] = linesFor(id);
    expect(line).toBeDefined();
    expect(line.msg).toBe("GET /api/v1/does-not-exist 404");
    expect(line.level).toBe(40);
    expect(line.res.statusCode).toBe(404);
  });

  it("adds the userId once the user is logged in", async () => {
    const { agent, user } = await createUserAndLogin();

    const res = await agent.get("/api/v1/projects");

    const [line] = linesFor(res.headers["x-request-id"]);
    expect(res.status).toBe(200);
    expect(line.userId).toBe(String(user._id));
    expect(line.level).toBe(30);
  });

  it("hides the cookie and the Authorization header", async () => {
    const { agent, accessToken, refreshToken } = await createUserAndLogin();

    const res = await agent
      .get("/api/v1/projects")
      .set("Authorization", `Bearer ${accessToken}`);

    const [line] = linesFor(res.headers["x-request-id"]);
    expect(line.req.headers.authorization).toBe("[Redacted]");
    expect(line.req.headers.cookie).toBe("[Redacted]");
    // the strong check: the secrets appear in NO line, including the login's
    // own lines (whose response sets the cookies)
    const everything = JSON.stringify(logs);
    expect(everything).not.toContain(accessToken);
    expect(everything).not.toContain(refreshToken);
  });

  it("does not log a healthy health check", async () => {
    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(logs).toHaveLength(0);
  });
});

describe("getLogger() deep inside the code", () => {
  it("carries the request id without being passed req", async () => {
    const { user } = await createUserAndLogin();
    vi.mocked(emailQueue.add).mockImplementationOnce(async () => {
      await new Promise((r) => setTimeout(r, 5)); // a real await, so ALS must survive it
      getLogger().error("email queue failed");
      throw new Error("queue down");
    });

    const res = await request(app)
      .post("/api/v1/users/forgot-password")
      .send({ email: user.email });
    const id = res.headers["x-request-id"];

    const msgs = linesFor(id).map((l) => l.msg);
    expect(msgs).toContain("email queue failed");
    // enqueueEmail's own catch also logs with the same request id
    expect(msgs).toContain("Could not queue email");
  });

  it("puts the request id on the job, so worker logs can be matched", async () => {
    const { user } = await createUserAndLogin();

    const res = await request(app)
      .post("/api/v1/users/forgot-password")
      .send({ email: user.email });

    expect(emailQueue.add).toHaveBeenCalledWith(
      "forgotPassword",
      expect.objectContaining({ requestId: res.headers["x-request-id"] }),
    );
  });
});

describe("a 500 error", () => {
  it("logs the real stack with the request id", async () => {
    const { agent } = await createUserAndLogin();
    const project = await createProject(agent);
    vi.spyOn(Project, "findOne").mockImplementationOnce(() => {
      throw new Error("boom: database exploded");
    });

    const res = await agent.get(`/api/v1/projects/${project.id}`);

    expect(res.status).toBe(500);
    expect(res.body.code).toBe("INTERNAL");

    const [line] = linesFor(res.headers["x-request-id"]);
    expect(line.level).toBe(50);
    expect(line.err.message).toBe("boom: database exploded");
    expect(line.err.stack).toContain("request-id.test.ts");
  });
});
