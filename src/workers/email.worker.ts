import "dotenv/config";
import { Worker } from "bullmq";
import { EMAIL_QUEUE, type EmailJobData } from "../queues/email.shared.ts";
import { processEmailJob } from "./email.processor.ts";
import { Redis } from "ioredis";
import { env } from "../env.ts";
import { logger } from "../utils/logger.ts";

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Email worker: unhandled promise rejection");
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Email worker: uncaught exception");
  process.exit(1);
});

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

const worker = new Worker<EmailJobData>(
  EMAIL_QUEUE,
  (job) => processEmailJob(job),
  {
    connection,
    concurrency: 5,
  },
);

worker.on("ready", () => logger.info("Email worker ready"));
worker.on("error", (err) => logger.error({ err }, "Email worker error"));
worker.on("failed", (job, err) => {
  const left = (job?.opts.attempts ?? 1) - (job?.attemptsMade ?? 0);
  logger.warn(
    {
      err,
      jobId: job?.id,
      requestId: job?.data.requestId,
      attemptsMade: job?.attemptsMade,
    },
    left > 0 ? "Email job failed, will retry" : "Email job failed for good",
  );
});

// graceful shutdown, because this is a separate process so we'll need to shut it down again here

const SHUTDOWN_TIMEOUT_MS = 10_000;
let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Email worker shutting down");

  const forceTimer = setTimeout(() => {
    logger.error(
      { timeoutMs: SHUTDOWN_TIMEOUT_MS },
      "Worker shutdown timed out, forcing exit",
    );
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();
  try {
    await worker.close();
    await connection.quit();
    clearTimeout(forceTimer);
    logger.info("Email worker stopped");
    process.exit(0);
  } catch (err) {
    clearTimeout(forceTimer);
    logger.error({ err }, "Error during worker shutdown");
    process.exit(1);
  }
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
