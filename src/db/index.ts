import mongoose from "mongoose";
import { env } from "../env.ts";

const connectDB = async () => {
  try {
    await mongoose.connect(env.MONGODB_URI!);
    console.log("🚀 MongoDB connected");
  } catch (err) {
    console.error(`❌ Mongo DB connection error: ${err}`);
    process.exit(1);
  }
};

export { connectDB };
