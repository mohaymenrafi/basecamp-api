import { afterAll, afterEach, beforeAll, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import "../../src/db/register-plugins.ts";

// The API only puts email jobs on a BullMQ queue; the worker sends them.
// Fake BullMQ and ioredis so no test needs a running Redis. Tests check
// what was queued with vi.mocked(emailQueue.add).
vi.mock("ioredis", () => ({
  Redis: class {
    on = vi.fn();
    quit = vi.fn(async () => "OK");
  },
}));

vi.mock("bullmq", () => ({
  Queue: class {
    add = vi.fn(async () => ({ id: "test-job" }));
    on = vi.fn();
    close = vi.fn(async () => {});
  },
}));

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
});

afterEach(async () => {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});
