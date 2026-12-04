import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { logger } from "../logger.js";

export type AppError = Error & { statusCode?: number; code?: string };

export class HttpError extends Error {
  public statusCode: number;
  public code: string;
  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = "HttpError";
  }
}

export function isHttpError(err: unknown): err is HttpError {
  return err instanceof HttpError;
}

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  const e = err as AppError;

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: err.flatten().fieldErrors,
      },
    });
  }

  if (isHttpError(e)) {
    return res.status(e.statusCode).json({
      error: { code: e.code, message: e.message },
    });
  }

  if (e instanceof Error) {
    logger.error({ err: e }, "unhandled error");
    const message =
      process.env.NODE_ENV === "production"
        ? "Internal server error"
        : e.message;
    return res.status(500).json({ error: { code: "INTERNAL_ERROR", message } });
  }

  logger.error({ err }, "unknown error");
  return res
    .status(500)
    .json({ error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
