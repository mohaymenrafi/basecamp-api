import "dotenv/config";
import "./db/register-plugins.ts";
import app from "./app.ts";

import { connectDB } from "./db/index.ts";
import { env } from "./env.ts";
import { logger } from "./utils/logger.ts";

const port = env.PORT || 8000;

connectDB()
  .then(() => {
    app.listen(port, () => {
      logger.info({ port }, "Server listening");
    });
  })
  .catch((error) => {
    logger.fatal({ err: error }, "Server failed to start");
    process.exit(1);
  });
