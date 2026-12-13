import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../features/auth/use-auth";

export function GuestRoute() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <Outlet />;
}
