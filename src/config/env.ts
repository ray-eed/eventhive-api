import dotenv from "dotenv";
import type { SignOptions } from "jsonwebtoken";
import path from "path";

dotenv.config({
  path: path.join(process.cwd(), ".env"),
});

const getRequiredEnv = (name: string): string => {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`${name} environment variable is required`);
  }
  return value;
};

const config = {
  port: Number(process.env.PORT) || 5000,
  connection_string: process.env.DATABASE_URL ?? "",
  jwt_secret: getRequiredEnv("JWT_SECRET"),
  jwt_expires_in: (process.env.JWT_EXPIRES_IN ||
    "7d") as NonNullable<SignOptions["expiresIn"]>,
};

export default config;
