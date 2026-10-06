import * as z from "zod";

export const objectId = (label = "ID") =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, `Invalid ${label}`);
