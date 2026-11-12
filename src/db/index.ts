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

export { connectDB };
