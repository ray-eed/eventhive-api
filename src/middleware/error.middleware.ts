import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

/**
 * Centralized Express error handler. Formats AppError, JSON parse errors,
 * and unexpected failures without leaking stack traces or raw SQL errors.
 */
export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof AppError) {
    const payload: {
      success: false;
      message: string;
      errors?: typeof err.errors;
    } = {
      success: false,
      message: err.message,
    };
    if (err.errors !== undefined) {
      payload.errors = err.errors;
    }

    res.status(err.statusCode).json(payload);
    return;
  }

  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};
