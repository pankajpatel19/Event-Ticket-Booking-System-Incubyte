import { Navigate, Outlet } from "react-router-dom";
import type { UserRole } from "../../features/auth/auth.types";
import { useAuth } from "../../features/auth/use-auth";

export function RoleRoute({ role }: { role: UserRole }) {
  const { user } = useAuth();
  return user?.role === role ? (
    <Outlet />
  ) : (
    <Navigate to="/dashboard" replace />
  );
}
