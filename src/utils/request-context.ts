import { AsyncLocalStorage } from "node:async_hooks";
import type { Logger } from "pino";
import { logger } from "./logger.ts";

type RequestContext = {
  requestId: string;
  log: Logger;
};

export const requestContext = new AsyncLocalStorage<RequestContext>();

export function getLogger(): Logger {
  return requestContext.getStore()?.log ?? logger;
}

export function getRequestId(): string | undefined {
  return requestContext.getStore()?.requestId;
}
