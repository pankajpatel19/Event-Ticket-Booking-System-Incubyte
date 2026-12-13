import { createContext } from "react";
import type { AuthUser, LoginResponse } from "./auth.types";

export type AuthContextValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  signIn: (response: LoginResponse) => void;
  signOut: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
