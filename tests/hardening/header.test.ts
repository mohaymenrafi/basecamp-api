import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../../src/app.ts";
import { createUserAndLogin, DEFAULT_PASSWORD } from "../helpers/factories.ts";

const API = "/api/v1";
const ORIGIN = "http://localhost:3000";

describe("security headers (helmet)", () => {
  it("sets the helmet defaults and hides x-powered-by", async () => {
    const res = await request(app).get(`${API}/health`);

    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.headers["strict-transport-security"]).toBeDefined();
  });

  it("sets them on error responses too", async () => {
    const res = await request(app).get(`${API}/does-not-exist`);
    expect(res.status).toBe(404);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("Cache-Control: no-store", () => {
  it("is set on an authenticated GET", async () => {
    const { agent } = await createUserAndLogin();
    const res = await agent.get(`${API}/users/me`);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("is set on a 401 too", async () => {
    const res = await request(app).get(`${API}/projects`);
    expect(res.status).toBe(401);
    expect(res.headers["cache-control"]).toBe("no-store");
  });
});

describe("CORS", () => {
  it.each(["Authorization", "Content-Type", "X-Request-Id", "X-Socket-Id"])(
    "the preflight allows the %s header",
    async (header) => {
      const res = await request(app)
        .options(`${API}/projects`)
        .set("Origin", ORIGIN)
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", header.toLowerCase());

      expect(res.status).toBe(204);
      expect(res.headers["access-control-allow-headers"]).toContain(header);
    },
  );
});

describe("Cache-Control: no-store on login", () => {
  it("is set on a login response (it carries tokens)", async () => {
    const { user } = await createUserAndLogin();
    const res = await request(app)
      .post(`${API}/users/login`)
      .send({ email: user.email, password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
  });
});

describe("compression", () => {
  it("gzips a big response when the client accepts gzip", async () => {
    const res = await request(app)
      .get(`${API}/openapi.json`)
      .set("Accept-Encoding", "gzip");

    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBe("gzip");
    expect(res.body.openapi).toBeDefined(); // supertest unzips
  });

  it("does not gzip when the client does not ask for it", async () => {
    const res = await request(app)
      .get(`${API}/openapi.json`)
      .set("Accept-Encoding", "identity");

    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBeUndefined();
  });
});

describe("CORS (other side)", () => {
  it("the preflight does not allow a header that is not on the list", async () => {
    const res = await request(app)
      .options(`${API}/projects`)
      .set("Origin", ORIGIN)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "x-evil");

    expect(res.headers["access-control-allow-headers"]).not.toMatch(/x-evil/i);
  });

  it("exposes X-Request-Id and Retry-After to the browser", async () => {
    const res = await request(app).get(`${API}/health`).set("Origin", ORIGIN);

    const exposed = res.headers["access-control-expose-headers"];
    expect(exposed).toContain("X-Request-Id");
    expect(exposed).toContain("Retry-After");
  });
});
