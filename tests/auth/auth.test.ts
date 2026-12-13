import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../../src/app.ts";
import {
  emailQueue,
  ENQUEUE_TIMEOUT_MS,
} from "../../src/queues/email.queue.ts";
import { User } from "../../src/models/user.models.ts";
import {
  createUser,
  createUserAndLogin,
  DEFAULT_PASSWORD,
  login,
} from "../helpers/factories.ts";
import { Session } from "../../src/models/session.models.ts";
import { ErrorCode } from "../../src/utils/error-code.ts";

const API = "/api/v1/users";

// test register
describe("POST /users/register", () => {
  it("creates an unverified user and send a verification email", async () => {
    // act
    const res = await request(app).post(`${API}/register`).send({
      email: "alice@test.com",
      username: "alice",
      password: "password123",
    });
    // assert: resposne
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe("alice@test.com");
    expect(res.body.data.user.password).toBeUndefined();

    // assert:side effects
    expect(emailQueue.add).toHaveBeenCalledOnce();
    expect(emailQueue.add).toHaveBeenCalledWith(
      "verifyEmail",
      expect.objectContaining({
        template: "verifyEmail",
        to: "alice@test.com",
        vars: expect.objectContaining({ username: "alice" }),
      }),
    );
    const idDb = await User.findOne({ email: "alice@test.com" });
    expect(idDb?.isEmailVerified).toBe(false);
  });

  it("links the verification email to the frontend, not the API", async () => {
    await request(app).post(`${API}/register`).send({
      email: "linky@test.com",
      username: "linky",
      password: "password123",
    });
    await request(app)
      .post(`${API}/resend-email-verification`)
      .send({ email: "linky@test.com" });

    const urls = vi
      .mocked(emailQueue.add)
      .mock.calls.map(([, job]) => (job as { vars: { url: string } }).vars.url);

    expect(urls).toHaveLength(2);
    for (const url of urls) {
      expect(url).toMatch(/^http:\/\/localhost:3000\/verify-email\/[0-9a-f]+$/);
    }
  });

  it("still registers the user when the email cannot be queued (Redis down)", async () => {
    vi.mocked(emailQueue.add).mockRejectedValueOnce(
      new Error("Connection is closed"),
    );

    const res = await request(app).post(`${API}/register`).send({
      email: "bob@test.com",
      username: "bob",
      password: "password123",
    });

    expect(res.status).toBe(201);
    expect(await User.exists({ email: "bob@test.com" })).toBeTruthy();
  });

  it("does not hang when Redis never answers", async () => {
    // BullMQ waits forever for a first connection; enqueueEmail must give up.
    vi.mocked(emailQueue.add).mockImplementationOnce(
      () => new Promise(() => {}),
    );

    const started = Date.now();
    const res = await request(app).post(`${API}/register`).send({
      email: "carol@test.com",
      username: "carol",
      password: "password123",
    });

    expect(res.status).toBe(201);
    expect(Date.now() - started).toBeLessThan(ENQUEUE_TIMEOUT_MS + 2_000);
  });
});

describe("POST /users/logout", () => {
  it("Revokes the session, so the old accessToken stops working", async () => {
    const { agent, accessToken } = await createUserAndLogin();
    await agent.post(`${API}/logout`).expect(200);

    const res = await request(app)
      .get(`${API}/me`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(res.status).toBe(401);
    expect(await Session.countDocuments()).toBe(0);
  });
});

describe("POST /users/login", () => {
  it("logs in, sets both cookies, and creates a session", async () => {
    const { email } = await createUser();
    const res = await request(app)
      .post(`${API}/login`)
      .send({ email, password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(await Session.countDocuments()).toBe(1);
    const cookies = res.headers["set-cookie"] as unknown as string[];

    expect(cookies).toEqual(
      expect.arrayContaining([
        expect.stringContaining("accessToken="),
        expect.stringContaining("refreshToken="),
      ]),
    );
  });

  it("return the same 401 for an unknown email and a wrong password", async () => {
    const { email } = await createUser();
    const wrongPassword = await request(app)
      .post(`${API}/login`)
      .send({ email, password: "anyting" });

    const unknownEmail = await request(app)
      .post(`${API}/login`)
      .send({ email: "fail@test.com", password: DEFAULT_PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBeDefined();
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
    expect(await Session.countDocuments()).toBe(0);
  });

  it("blocks an unverified user", async () => {
    const user = await createUser({ isEmailVerified: false });
    const res = await request(app)
      .post(`${API}/login`)
      .send({ email: user.email, password: DEFAULT_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe(ErrorCode.EMAIL_NOT_VERIFIED);
  });
});

describe("POST /users/refresh-token", () => {
  it("returns new token", async () => {
    const { agent, refreshToken } = await createUserAndLogin();
    const res = await agent.post(`${API}/refresh-token`);

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
    expect(res.body.data.refreshToken).not.toBe(refreshToken);
  });

  it("returns 401 (not 500) when there is no cookie and no body", async () => {
    const res = await request(app).post(`${API}/refresh-token`);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe(ErrorCode.UNAUTHORIZED);
  });
});

describe("POST /users/change-password", () => {
  it("revokes the other session and keeps the current one", async () => {
    const user = await createUser();
    const deviceA = await login(user.email);
    const deviceB = await login(user.email);

    await deviceA.agent.post(`${API}/change-password`).send({
      oldPassword: DEFAULT_PASSWORD,
      newPassword: "newpass123",
    });
    expect((await deviceB.agent.get(`${API}/me`)).status).toBe(401);
    expect((await deviceA.agent.get(`${API}/me`)).status).toBe(200);
  });
});

describe("POST /users/forgot-password", () => {
  it("returns the same 200 for an unknown email and does not send email", async () => {
    const { email } = await createUser();
    // call the api for unknown user
    const unknownUser = await request(app)
      .post(`${API}/forgot-password`)
      .send({ email: "nobody@test.com" });

    expect(unknownUser.status).toBe(200);
    expect(emailQueue.add).not.toHaveBeenCalled();

    const knownUser = await request(app)
      .post(`${API}/forgot-password`)
      .send({ email });

    expect(knownUser.status).toBe(200);
    expect(emailQueue.add).toHaveBeenCalledOnce();
    expect(emailQueue.add).toHaveBeenCalledWith(
      "forgotPassword",
      expect.objectContaining({ template: "forgotPassword", to: email }),
    );

    expect(unknownUser.body.message).toBeDefined();
    expect(unknownUser.body.message).toBe(knownUser.body.message);
  });
});

it("return 409 for a duplicate email", async () => {
  const { email } = await createUser();
  const duplicateUser = await request(app).post(`${API}/register`).send({
    email,
    username: "nobody",
    password: "nobody123",
  });
  expect(duplicateUser.status).toBe(409);
});

// The demo password is public. If a visitor could change it, "Try the demo"
// would stop working for everyone else.
describe("demo accounts", () => {
  it("cannot change their password", async () => {
    const { user, agent } = await createUserAndLogin({
      email: "demo@seed.test",
    });

    const res = await agent
      .post(`${API}/change-password`)
      .send({ oldPassword: DEFAULT_PASSWORD, newPassword: "new-password" });

    expect(res.status).toBe(403);
    await login(user.email);
  });

  it("never get a password reset token", async () => {
    const user = await createUser({ email: "demo@seed.test" });

    const res = await request(app)
      .post(`${API}/forgot-password`)
      .send({ email: user.email });

    expect(res.status).toBe(200);
    const stored = await User.findById(user._id).select("+forgotPasswordToken");
    expect(stored?.forgotPasswordToken).toBeUndefined();
  });
});
