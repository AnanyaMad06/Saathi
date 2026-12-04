import { Request, Response, NextFunction } from "express";
import { ZodSchema } from "zod";
import { HttpError } from "./error.js";

export function validate(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(new HttpError("Validation failed", 400, "VALIDATION_ERROR"));
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateParams(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      next(new HttpError("Invalid parameters", 400, "VALIDATION_ERROR"));
      return;
    }
    req.params = result.data;
    next();
  };
}
