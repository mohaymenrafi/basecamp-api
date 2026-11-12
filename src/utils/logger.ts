import { pino, type LoggerOptions } from "pino";
import { env } from "../env.ts";

export const loggerOptions: LoggerOptions = {
  level: env.LOG_LEVEL,
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
    ],
    censor: "[Redacted]",
  },
};

export const logger = pino({
  ...loggerOptions,
  transport:
    env.NODE_ENV === "development"
      ? {
          target: "pino-pretty",
          options: {
            ignore: "pid,hostname,req,res",
            translateTime: "SYS:HH:MM:ss",
          },
        }
      : undefined,
});
