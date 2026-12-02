import type { Role } from "../../types";

export interface ISignupPayload {
  name: string;
  email: string;
  password: string;
  role: Role;
}

export interface ILoginPayload {
  email: string;
  password: string;
}

export interface ISafeUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  created_at: Date;
  updated_at: Date;
}

export interface IAuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface ILoginResult {
  token: string;
  user: IAuthUser;
}
