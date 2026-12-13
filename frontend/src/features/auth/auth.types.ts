export type UserRole = "USER" | "ADMIN";

export type AuthUser = {
  id: string;
  email: string;
  role: UserRole;
  createdAt: string;
};

export type LoginResponse = {
  accessToken: string;
  tokenType: "Bearer";
  user: AuthUser;
};

export type Credentials = {
  email: string;
  password: string;
};

export type RegistrationInput = Credentials & { confirmPassword: string };
