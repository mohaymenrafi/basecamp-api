import type { Server } from "node:http";
import { logger } from "./logger.ts";

type ShutdownOptions = {
  server: Server;
  closeDb: () => Promise<void>;
  exit?: (code: number) => void;
  timeoutMs?: number;
};

export function createShutdown({
  server,
  closeDb,
  exit = process.exit,
  timeoutMs = 10_000,
}: ShutdownOptions) {
  let shuttingDown = false;
  return async function shutdown(signal: string) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down");

    const forceTimer = setTimeout(() => {
      logger.error({ timeoutMs }, "Shutdown timed out, forcing exit");
      server.closeAllConnections();
      exit(1);
    }, timeoutMs);
    forceTimer.unref();

    try {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      await closeDb();
      clearTimeout(forceTimer);
      logger.info("Shutdown complete");
      exit(0);
    } catch (err) {
      clearTimeout(forceTimer);
      logger.error({ err }, "Error during shutdown");
      exit(1);
    }
  };
}
