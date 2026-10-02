import type { NextFunction, Request, Response } from "express";
import z, { type ZodType } from "zod";

import { ApiError, type FieldError } from "../utils/api-error.ts";

type Schemas = { body?: ZodType; params?: ZodType; query?: ZodType };

type Source = keyof Schemas;

const format = (issues: z.core.$ZodIssue[]): FieldError[] => {
  return issues.map((issue) => ({
    field: issue.path.map(String).join("."),
    message: issue.message,
  }));
};

export const validate =
  (schemas: Schemas) => (req: Request, res: Response, next: NextFunction) => {
    const errors: FieldError[] = [];

    const overwrite = (source: Source, value: unknown) => {
      Object.defineProperty(req, source, {
        value,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    };
    const sources = ["body", "params", "query"] as Source[];

    for (const source of sources) {
      const schema = schemas[source];
      if (!schema) continue;

      const result = schema.safeParse(req[source]);
      if (result.success) {
        overwrite(source, result.data);
      } else {
        errors.push(...format(result.error.issues));
      }
    }

    if (errors.length) {
      throw new ApiError(422, "Received data is not valid", "", errors);
    }
    next();
  };
