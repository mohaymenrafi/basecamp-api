import { type Request, type RequestHandler, type Response } from "express";
import { pinoHttp } from "pino-http";
import { logger } from "../utils/logger.ts";
import { randomUUID } from "node:crypto";
import { requestContext } from "../utils/request-context.ts";

const REQUEST_ID_HEADER = "X-Request-Id";
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;
const HEALTH_URL = "/api/v1/health";

const httpLogger = pinoHttp<Request, Response>({
  logger,
  quietReqLogger: true,
  genReqId(req: Request, res: Response) {
    const incoming = req.headers["x-request-id"];
    const id =
      typeof incoming === "string" && SAFE_REQUEST_ID.test(incoming)
        ? incoming
        : randomUUID();
    res.setHeader(REQUEST_ID_HEADER, id);
    return id;
  },
  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    if (req.originalUrl === HEALTH_URL) return "silent";
    return "info";
  },
  customSuccessMessage(req, res) {
    return `${req.method} ${req.originalUrl} ${res.statusCode}`;
  },
  customErrorMessage(req, res) {
    return `${req.method} ${req.originalUrl} ${res.statusCode}`;
  },
  customProps(req) {
    return req.user ? { userId: String(req.user._id) } : {};
  },
});

const bindRequestContext: RequestHandler = (req, _res, next) => {
  requestContext.run(
    {
      requestId: String(req.id),
      log: req.log,
    },
    next,
  );
};

export const requestLogger = [httpLogger, bindRequestContext];
