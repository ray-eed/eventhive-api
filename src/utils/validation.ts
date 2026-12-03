import { AppError, type ValidationErrorDetail } from "./AppError";

export const MAX_PG_INT = 2_147_483_647;
export const MAX_NUMERIC_10_2_CENTS = 9_999_999_999;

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
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > MAX_PG_INT) {
    throw new AppError(400, "Validation Error", [
      { field: fieldName, message: "Must be a valid positive integer" },
    ]);
  }

  return parsed;
};

export const validatePositiveInt32 = (
  value: unknown,
  field: string,
  errors: ValidationErrorDetail[],
  message: string
): number | undefined => {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value <= 0 ||
    value > MAX_PG_INT
  ) {
    errors.push({ field, message });
    return undefined;
  }
  return value;
};

export const assertJsonObject = (body: unknown): Record<string, unknown> => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }
  return body as Record<string, unknown>;
};

export const throwIfValidationErrors = (
  errors: ValidationErrorDetail[]
): void => {
  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }
};
