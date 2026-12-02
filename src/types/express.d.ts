import type { Role } from "./index";

export interface JwtUserPayload {
  id: number;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
    }
  }
}
