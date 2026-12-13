import { UserRole } from '../generated/prisma/enums';

export type AuthenticatedUser = {
  id: string;
  email: string;
  role: UserRole;
};

export type AccessTokenPayload = {
  sub: string;
  email: string;
  role: UserRole;
};
