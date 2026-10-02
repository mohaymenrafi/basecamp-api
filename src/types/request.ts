import type { Request } from "express";

export type TypedRequest<B = {}, P = {}, Q = {}> = Request<P, {}, B, Q>;
