import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/env";
import { USER_ROLE, type Role } from "../types";
import { AppError } from "../utils/AppError";

const extractToken = (authHeader: string | undefined): string | null => {
  if (!authHeader) {
    return null;
  }

  const trimmed = authHeader.trim();
  if (trimmed.length === 0) {
    return null;
  }

  // Accept both "Bearer <JWT_TOKEN>" and raw "<JWT_TOKEN>" headers.
  if (trimmed.toLowerCase().startsWith("bearer ")) {
    const token = trimmed.slice(7).trim();
    return token.length > 0 ? token : null;
  }

  if (/\s/.test(trimmed)) {
    return null;
  }

  return trimmed;
};

/**
 * Authenticates the request using a JWT and enforces optional role-based access control.
 */
const auth = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractToken(req.headers.authorization);
    if (!token) {
      next(new AppError(401, "Unauthorized: Authentication token is required"));
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwt_secret);
      if (
        typeof decoded !== "object" ||
        decoded === null ||
        typeof decoded.id !== "number" ||
        (decoded.role !== USER_ROLE.attendee &&
          decoded.role !== USER_ROLE.organizer)
      ) {
        next(new AppError(401, "Unauthorized: Invalid token payload"));
        return;
      }

      if (roles.length > 0 && !roles.includes(decoded.role)) {
        next(new AppError(403, "Forbidden: Insufficient permissions"));
        return;
      }

      req.user = {
        id: decoded.id,
        role: decoded.role,
      };
      next();
    } catch {
      next(new AppError(401, "Unauthorized: Invalid or expired token"));
    }
  };
};

export default auth;
