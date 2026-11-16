import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import app from "../src/app.ts";
import { checkDB } from "../src/db/index.ts";

type Admin = ReturnType<NonNullable<typeof mongoose.connection.db>["admin"]>;

describe("GET /api/v1/health", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns 200 and db: up when MongoDB answers", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.data.db).toBe("up");
  });

  it("returns 503 when the DB ping fails", async () => {
    vi.spyOn(mongoose.connection.db!, "admin").mockReturnValue({
      ping: () => Promise.reject(new Error("connection refused")),
    } as unknown as Admin);

    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Database unavailable");
  });

  it("returns 503 when the connection is not open", async () => {
    // vi.restoreAllMocks() does not undo a getter spy, so restore it by hand.
    const spy = vi
      .spyOn(mongoose.connection, "readyState", "get")
      .mockReturnValue(0);
    try {
      const res = await request(app).get("/api/v1/health");
      expect(res.status).toBe(503);
      expect(res.body.message).toBe("Database unavailable");
    } finally {
      spy.mockRestore();
    }
  });
});

describe("checkDB", () => {
  afterEach(() => vi.restoreAllMocks());

  it("resolves when MongoDB answers", async () => {
    await expect(checkDB()).resolves.toBeUndefined();
  });

  it("rejects when the ping takes longer than the timeout", async () => {
    vi.spyOn(mongoose.connection.db!, "admin").mockReturnValue({
      ping: () => new Promise(() => {}), // never answers
    } as unknown as Admin);

    await expect(checkDB(50)).rejects.toThrow("timed out after 50 ms");
  });
});

describe("unknown route", () => {
  it("returns a JSON 404", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
