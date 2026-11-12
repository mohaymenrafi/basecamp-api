import express, { type Express, type Request, type Response } from "express";
import cors from "cors";

import { errorHandler } from "./middlewares/error-handler.ts";
import { openApiDocument } from "./openapi/document.ts";

import healthcheckRouter from "./routes/healthcheck.routes.ts";
import authRouter from "./routes/auth.routes.ts";
import projectsRouter from "./routes/project.routes.ts";

import cookieParser from "cookie-parser";
import { env } from "./env.ts";
import { ApiError } from "./utils/api-error.ts";
import { requestLogger } from "./middlewares/request-logger.ts";

const app: Express = express();

// basic config
app.use(requestLogger);
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

//cors config
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id"],
  }),
);

app.get("/api/v1/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});
app.use("/api/v1/health", healthcheckRouter);
app.use("/api/v1/users", authRouter);
app.use("/api/v1/projects", projectsRouter);

app.get("/", (req, res) => {
  res.status(200).send("Welcome to Basecamp");
});

app.use((req, res, next) => {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
});

app.use(errorHandler);

export default app;
