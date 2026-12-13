import { apiClient } from "../../lib/api-client";
import type { AuthUser, Credentials, LoginResponse } from "./auth.types";

export async function register(credentials: Credentials): Promise<AuthUser> {
  const response = await apiClient.post<AuthUser>(
    "/auth/register",
    credentials,
  );
  return response.data;
}

export async function login(credentials: Credentials): Promise<LoginResponse> {
  const response = await apiClient.post<LoginResponse>(
    "/auth/login",
    credentials,
  );
  return response.data;
}
