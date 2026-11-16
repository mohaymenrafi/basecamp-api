import mongoose from "mongoose";
import { env } from "../env.ts";
import { logger } from "../utils/logger.ts";

const connectDB = async () => {
  try {
    await mongoose.connect(env.MONGODB_URI!);
    logger.info("MongoDB connected");
  } catch (err) {
    logger.fatal({ err }, "Mongo DB connection failed");
    process.exit(1);
  }
};

const checkDB = async (timeoutMs = 2000) => {
  const db = mongoose.connection.db;
  if (mongoose.connection.readyState !== 1 || !db) {
    throw new Error("MongoDB is not connected");
  }

  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`MongoDB ping timed out after ${timeoutMs} ms`)),
      timeoutMs,
    );
  });

  try {
    await Promise.race([db.admin().ping(), timeout]);
  } finally {
    clearTimeout(timer);
  }
};

export { connectDB, checkDB };
