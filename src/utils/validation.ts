import { AppError, type ValidationErrorDetail } from "./AppError";

/**
 * Parses a route parameter (e.g., :id) as a positive integer or throws 400.
 */
export const parsePositiveIntId = (
  rawId: string | string[] | undefined,
  fieldName = "id"
): number => {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId)) {
    throw new AppError(400, "Validation Error", [
      { field: fieldName, message: "Must be a valid positive integer" },
    ]);
  }

  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(400, "Validation Error", [
      { field: fieldName, message: "Must be a valid positive integer" },
    ]);
  }

  return parsed;
};

/**
 * Ensures the request body is a plain JSON object or throws 400.
 */
export const assertJsonObject = (body: unknown): Record<string, unknown> => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }
  return body as Record<string, unknown>;
};

/**
 * Throws a structured 400 Validation Error when one or more fields fail validation.
 */
export const throwIfValidationErrors = (
  errors: ValidationErrorDetail[]
): void => {
  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }
};
