import type { Request, Response } from "express";
import { USER_ROLE, type Role } from "../../types";
import type { ValidationErrorDetail } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import {
  assertJsonObject,
  throwIfValidationErrors,
} from "../../utils/validation";
import type { ILoginPayload, ISignupPayload } from "./auth.interface";
import { authService } from "./auth.service";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES: readonly Role[] = [USER_ROLE.attendee, USER_ROLE.organizer];

const validateSignupBody = (rawBody: unknown): ISignupPayload => {
  const body = assertJsonObject(rawBody);
  const errors: ValidationErrorDetail[] = [];

  const { name, email, password, role } = body;

  if (typeof name !== "string" || name.trim().length === 0) {
    errors.push({ field: "name", message: "Name is required" });
  } else if (name.trim().length > 255) {
    errors.push({
      field: "name",
      message: "Name must be at most 255 characters",
    });
  }

  let normalizedEmail = "";
  if (typeof email !== "string" || email.trim().length === 0) {
    errors.push({ field: "email", message: "Email is required" });
  } else {
    normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail.length > 255 || !EMAIL_REGEX.test(normalizedEmail)) {
      errors.push({
        field: "email",
        message: "Please provide a valid email address",
      });
    }
  }

  if (typeof password !== "string" || password.length < 6) {
    errors.push({
      field: "password",
      message: "Password must be at least 6 characters long",
    });
  }

  let resolvedRole: Role = USER_ROLE.attendee;
  if (role !== undefined) {
    if (typeof role !== "string" || !VALID_ROLES.includes(role as Role)) {
      errors.push({
        field: "role",
        message: "Role must be either 'attendee' or 'organizer'",
      });
    } else {
      resolvedRole = role as Role;
    }
  }

  throwIfValidationErrors(errors);

  return {
    name: (name as string).trim(),
    email: normalizedEmail,
    password: password as string,
    role: resolvedRole,
  };
};

const validateLoginBody = (rawBody: unknown): ILoginPayload => {
  const body = assertJsonObject(rawBody);
  const errors: ValidationErrorDetail[] = [];

  const { email, password } = body;

  let normalizedEmail = "";
  if (typeof email !== "string" || email.trim().length === 0) {
    errors.push({ field: "email", message: "Email is required" });
  } else {
    normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      errors.push({
        field: "email",
        message: "Please provide a valid email address",
      });
    }
  }

  if (typeof password !== "string" || password.length === 0) {
    errors.push({ field: "password", message: "Password is required" });
  }

  throwIfValidationErrors(errors);

  return {
    email: normalizedEmail,
    password: password as string,
  };
};

/**
 * POST /api/v1/auth/signup
 */
const signupUser = async (req: Request, res: Response): Promise<void> => {
  const input = validateSignupBody(req.body);
  const result = await authService.registerUserIntoDB(input);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "User registered successfully",
    data: result,
  });
};

/**
 * POST /api/v1/auth/login
 */
const loginUser = async (req: Request, res: Response): Promise<void> => {
  const input = validateLoginBody(req.body);
  const result = await authService.loginUserIntoDB(input);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Login successful",
    data: result,
  });
};

export const authController = {
  signupUser,
  loginUser,
};
