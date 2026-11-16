import { createServer } from "node:http";
import { once } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { createShutdown } from "../../src/utils/shutdown.ts";

async function startServer() {
  const server = createServer((_req, res) => res.end("ok"));
  server.listen(0); // port 0 = the OS picks a free port
  await once(server, "listening");
  return server;
}

describe("createShutdown", () => {
  it("stops the server, closes the DB (in that order), then exits 0", async () => {
    const server = await startServer();
    const calls: string[] = [];
    server.on("close", () => calls.push("server closed"));
    const closeDb = vi.fn(async () => void calls.push("db closed"));
    const exit = vi.fn();

    await createShutdown({ server, closeDb, exit })("SIGTERM");

    expect(server.listening).toBe(false);
    expect(calls).toEqual(["server closed", "db closed"]);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("runs only once if the signal arrives twice", async () => {
    const server = await startServer();
    const closeDb = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdown({ server, closeDb, exit });

    await Promise.all([shutdown("SIGINT"), shutdown("SIGINT")]);

    expect(closeDb).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("exits 1 if closing the DB fails", async () => {
    const server = await startServer();
    const closeDb = vi.fn(async () => {
      throw new Error("boom");
    });
    const exit = vi.fn();

    await createShutdown({ server, closeDb, exit })("SIGTERM");

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("forces exit 1 when a request will not finish in time", async () => {
    // a server whose handler never answers
    let requestArrived!: () => void;
    const arrived = new Promise<void>((resolve) => (requestArrived = resolve));
    const server = createServer(() => requestArrived());
    server.listen(0);
    await once(server, "listening");
    const { port } = server.address() as { port: number };
    const hanging = fetch(`http://127.0.0.1:${port}`).catch(() => {});
    await arrived; // the request is now "in progress" on the server

    const exit = vi.fn();
    const closeDb = vi.fn(async () => {});
    // do not await: server.close() waits for the hanging request
    void createShutdown({ server, closeDb, exit, timeoutMs: 100 })("SIGTERM");

    await vi.waitFor(() => expect(exit).toHaveBeenCalled(), { timeout: 2000 });
    // The first exit is the forced one. The fake exit does not stop the code,
    // so later calls may follow; the real process.exit would end it here.
    expect(exit).toHaveBeenNthCalledWith(1, 1);
    await hanging;
  });
});
