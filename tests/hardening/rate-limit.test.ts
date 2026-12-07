import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../../src/app.ts";
import { ErrorCode } from "../../src/utils/error-code.ts";
import { createUserAndLogin, DEFAULT_PASSWORD } from "../helpers/factories.ts";

// The test config sets a high limit so the other test files can log in as
// often as they like. Here we want the real, small limit: 3 per window.
// TRUST_PROXY=1 lets each test pick its own client IP with X-Forwarded-For,
// so the counters of one test never leak into the next.
vi.mock("../../src/env.ts", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../src/env.ts")>();
  return {
    ...original,
    env: { ...original.env, AUTH_RATE_LIMIT_MAX: 3, TRUST_PROXY: 1 },
  };
});

const API = "/api/v1/users";

let nextIp = 0;
const freshIp = () => `10.0.0.${++nextIp}`;

function loginAs(ip: string, email = "nobody@test.com") {
  return request(app)
    .post(`${API}/login`)
    .set("X-Forwarded-For", ip)
    .send({ email, password: DEFAULT_PASSWORD });
}

describe("login rate limit", () => {
  it("answers the 4th attempt with 429 RATE_LIMITED", async () => {
    const ip = freshIp();

    for (let i = 1; i <= 3; i++) {
      const res = await loginAs(ip);
      expect(res.status).toBe(401); // wrong credentials, but not blocked
    }

    const res = await loginAs(ip);
    expect(res.status).toBe(429);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe(ErrorCode.RATE_LIMITED);
  });

  it("counts per client IP, not for everyone together", async () => {
    const blocked = freshIp();
    const other = freshIp();
    for (let i = 1; i <= 3; i++) await loginAs(blocked);
    expect((await loginAs(blocked)).status).toBe(429);

    expect((await loginAs(other)).status).toBe(401); // not 429
  });

  it("tells the client how long to wait", async () => {
    const ip = freshIp();
    for (let i = 1; i <= 3; i++) await loginAs(ip);

    const res = await loginAs(ip);
    expect(res.status).toBe(429);
    expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
    expect(res.headers["ratelimit-policy"]).toBeDefined();
    expect(res.headers["x-ratelimit-limit"]).toBeUndefined(); // legacy headers off
  });

  it("counts successful logins too", async () => {
    const { user } = await createUserAndLogin(); // logs in from 127.0.0.1
    const ip = freshIp();

    for (let i = 1; i <= 3; i++) {
      expect((await loginAs(ip, user.email)).status).toBe(200);
    }
    expect((await loginAs(ip, user.email)).status).toBe(429);
  });
});

describe("the other limited routes", () => {
  it("each route has its own counter", async () => {
    const ip = freshIp();
    for (let i = 1; i <= 4; i++) await loginAs(ip); // login is now blocked

    const register = await request(app)
      .post(`${API}/register`)
      .set("X-Forwarded-For", ip)
      .send({
        email: "a@test.com",
        username: "alice",
        password: DEFAULT_PASSWORD,
      });

    expect(register.status).toBe(201); // not 429
  });

  it("register returns 429 after 3 attempts (limiter runs before validate)", async () => {
    const ip = freshIp();
    const send = () =>
      request(app)
        .post(`${API}/register`)
        .set("X-Forwarded-For", ip)
        .send({ email: "bad", username: "x", password: "1" });

    for (let i = 1; i <= 3; i++) expect((await send()).status).toBe(422);
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.body.code).toBe(ErrorCode.RATE_LIMITED);
  });

  it("forgot-password returns 429 after 3 attempts", async () => {
    const ip = freshIp();
    const send = () =>
      request(app)
        .post(`${API}/forgot-password`)
        .set("X-Forwarded-For", ip)
        .send({ email: "nobody@test.com" });

    for (let i = 1; i <= 3; i++) expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(429);
  });

  it("resend-email-verification returns 429 after 3 attempts", async () => {
    // Public route now: no login, the email comes in the body.
    const { user } = await createUserAndLogin();
    const ip = freshIp();
    const send = () =>
      request(app)
        .post(`${API}/resend-email-verification`)
        .set("X-Forwarded-For", ip)
        .send({ email: user.email });

    // already verified → the same 200 as any other email, and each call counts
    for (let i = 1; i <= 3; i++) expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(429);
  });
});
