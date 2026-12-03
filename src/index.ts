import "dotenv/config";
import "./db/register-plugins.ts";
import app from "./app.ts";

import { connectDB } from "./db/index.ts";
import { env } from "./env.ts";
import { logger } from "./utils/logger.ts";
import { createShutdown } from "./utils/shutdown.ts";
import mongoose from "mongoose";
import { emailQueue } from "./queues/email.queue.ts";

const port = env.PORT || 8000;

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});

connectDB()
  .then(() => {
    const server = app.listen(port, (err?: Error) => {
      if (err) {
        logger.fatal({ err }, "Server failed to listen");
        process.exit(1);
      }
      logger.info({ port }, "Server listening");
    });
    const shutdown = createShutdown({
      server,
      closeDb: async () => {
        (await emailQueue.close(), await mongoose.disconnect());
      },
    });
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
    process.on("SIGINT", () => void shutdown("SIGINT"));
  })
  .catch((error) => {
    logger.fatal({ err: error }, "Server failed to start");
    process.exit(1);
  });
