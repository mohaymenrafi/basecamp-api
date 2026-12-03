import { Queue } from "bullmq";
import { EMAIL_QUEUE, type EmailJobData } from "./email.shared.ts";
import { Redis } from "ioredis";
import { env } from "../env.ts";
import { logger } from "../utils/logger.ts";
import { getLogger, getRequestId } from "../utils/request-context.ts";

export const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE, {
  connection: new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
  }),
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 5_000 },
    removeOnComplete: 1_000,
    removeOnFail: false,
  },
});

emailQueue.on("error", (err) => logger.error({ err }, "Email queue error"));

// enableOfflineQueue: false makes add() fail fast when Redis drops AFTER we
// connected. But if Redis was never reachable since startup, BullMQ waits for
// that first connection forever. This cap keeps the request from hanging.
export const ENQUEUE_TIMEOUT_MS = 2_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Timed out after ${ms}ms adding the email job`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function enqueueEmail(job: EmailJobData): Promise<boolean> {
  try {
    await withTimeout(
      emailQueue.add(job.template, { ...job, requestId: getRequestId() }),
      ENQUEUE_TIMEOUT_MS,
    );
    return true;
  } catch (err) {
    getLogger().error({ err, template: job.template }, "Could not queue email");
    return false;
  }
}
