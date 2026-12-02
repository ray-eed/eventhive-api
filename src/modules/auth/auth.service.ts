import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../../config/db";
import config from "../../config/env";
import { AppError } from "../../utils/AppError";
import type {
  ILoginPayload,
  ILoginResult,
  ISafeUser,
  ISignupPayload,
} from "./auth.interface";

interface IUserRow extends ISafeUser {
  password: string;
}

const SALT_ROUNDS = 10;

/**
 * Registers a new user with a hashed password and returns the public user record.
 */
const registerUserIntoDB = async (
  payload: ISignupPayload
): Promise<ISafeUser> => {
  const existing = await pool.query<{ id: number }>(
    "SELECT id FROM users WHERE email = $1 LIMIT 1",
    [payload.email]
  );

  if (existing.rows.length > 0) {
    throw new AppError(409, "Email is already registered");
  }

  const hashedPassword = await bcrypt.hash(payload.password, SALT_ROUNDS);

  try {
    const result = await pool.query<ISafeUser>(
      `
        INSERT INTO users (name, email, password, role)
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, email, role, created_at, updated_at
      `,
      [payload.name, payload.email, hashedPassword, payload.role]
    );

    const createdUser = result.rows[0];
    if (!createdUser) {
      throw new Error("Failed to create user");
    }

    return createdUser;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new AppError(409, "Email is already registered");
    }
    throw error;
  }
};

/**
 * Authenticates a user by email and password and issues a signed JWT.
 */
const loginUserIntoDB = async (
  payload: ILoginPayload
): Promise<ILoginResult> => {
  const result = await pool.query<IUserRow>(
    `
      SELECT id, name, email, password, role, created_at, updated_at
      FROM users
      WHERE email = $1
      LIMIT 1
    `,
    [payload.email]
  );

  const user = result.rows[0];
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(payload.password, user.password);
  if (!isPasswordValid) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    config.jwt_secret,
    { expiresIn: config.jwt_expires_in }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export const authService = {
  registerUserIntoDB,
  loginUserIntoDB,
};
