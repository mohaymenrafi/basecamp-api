import type { NextFunction, Request, Response, RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";

import type { ParsedQs } from "qs";

const asyncHandler = <
  P = ParamsDictionary,
  ResBody = any,
  ReqBody = any,
  ReqQuery = ParsedQs,
>(
  requestHandler: (
    req: Request<P, ResBody, ReqBody, ReqQuery>,
    res: Response<ResBody>,
    next: NextFunction,
  ) => unknown,
): RequestHandler<P, ResBody, ReqBody> => {
  return (req, res, next) => {
    // req.query is typed as ParsedQs by Express; the validate middleware
    // has already replaced it with the parsed ReqQuery shape
    Promise.resolve(
      requestHandler(
        req as unknown as Request<P, ResBody, ReqBody, ReqQuery>,
        res,
        next,
      ),
    ).catch(next);
  };
};

export { asyncHandler };
