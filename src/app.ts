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
import helmet from "helmet";
import compression from "compression";
import { noStore } from "./middlewares/no-store.ts";
import { Scalar } from "@scalar/express-api-reference";
const app: Express = express();

app.set("trust proxy", env.TRUST_PROXY || false);

// basic config
app.use(requestLogger);
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

const docsCsp = helmet.contentSecurityPolicy({
  directives: {
    ...helmet.contentSecurityPolicy.getDefaultDirectives(),
    "script-src": ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
    "connect-src": ["'self'", "https://cdn.jsdelivr.net"],
    "img-src": ["'self'", "data:", "https:"],
  },
});

//cors config
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "X-Request-Id",
      "X-Socket-Id",
    ],
    exposedHeaders: ["X-Request-Id", "Retry-After"],
  }),
);

app.get("/api/v1/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});
app.use(
  "/api/v1/docs",
  docsCsp,
  Scalar({
    url: "/api/v1/openapi.json",
    theme: "purple",
    bundle: false,
  }),
);
app.use("/api/v1/health", noStore, healthcheckRouter);
app.use("/api/v1/users", noStore, authRouter);
app.use("/api/v1/projects", noStore, projectsRouter);

app.get("/", (req, res) => {
  res.status(200).send("Welcome to Basecamp");
});

app.use((req, res, next) => {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
});

app.use(errorHandler);

export default app;
