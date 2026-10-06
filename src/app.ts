import express, { type Express, type Request, type Response } from "express";
import cors from "cors";

import { errorHandler } from "./middlewares/error-handler.ts";

import healthcheckRouter from "./routes/healthcheck.routes.ts";
import authRouter from "./routes/auth.routes.ts";
import projectsRouter from "./routes/project.routes.ts";

import cookieParser from "cookie-parser";

const app: Express = express();

// basic config
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

//cors config
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:3000",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  }),
);

app.use("/api/v1/healthcheck", healthcheckRouter);
app.use("/api/v1/users", authRouter);
app.use("/api/v1/projects", projectsRouter);

app.get("/", (req, res) => {
  res.status(200).send("Welcome to Basecamp");
});

app.use(errorHandler);

export default app;
