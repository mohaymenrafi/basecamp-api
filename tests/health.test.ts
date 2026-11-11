import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.ts";

describe("GET /api/v1/health", () => {
  it("returns 200", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
  });
});

describe("unknown route", () => {
  it("returns a JSON 404", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
