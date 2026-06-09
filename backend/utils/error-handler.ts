import type { NextFunction, Request, Response } from "express";
import logger from "./logger";

export class AppError extends Error {
  statusCode: number;
  status: string;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.status = statusCode >= 400 && statusCode < 500 ? "fail" : "error";
    Error.captureStackTrace(this, this.constructor);
  }
}

interface RequestWithId extends Request {
  requestId?: string;
}

export const errorHandler = (
  err: AppError | Error,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  const statusCode = "statusCode" in err ? err.statusCode : 500;
  const status = "status" in err ? err.status : "error";
  const requestId = (req as RequestWithId).requestId || "unknown";

  if (statusCode >= 500) {
    logger.error(`[${statusCode}] ${req.method} ${req.url}: ${err.message}`, {
      requestId,
      stack: err.stack,
      ip: req.ip,
    });
  } else if (statusCode >= 400) {
    logger.warn(`[${statusCode}] ${req.method} ${req.url}: ${err.message}`, {
      requestId,
      ip: req.ip,
    });
  }

  res.status(statusCode).json({
    status,
    message: err.message,
    requestId,
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  });
};

type AsyncRouteHandler<Req extends Request = Request> = (
  req: Req,
  res: Response,
  next: NextFunction,
) => Promise<void | Response>;

export const catchAsync = <Req extends Request = Request>(fn: AsyncRouteHandler<Req>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req as Req, res, next).catch(next);
  };
};
