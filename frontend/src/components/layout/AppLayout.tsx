import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../features/auth/use-auth";

export function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link
          className="brand-mark"
          to="/dashboard"
          aria-label="Gather dashboard"
        >
          <span className="brand-icon" aria-hidden="true">
            g
          </span>
          <span>gather</span>
        </Link>
        <nav className="app-navigation" aria-label="Main navigation">
          <Link to="/events">Explore events</Link>
          <Link to="/dashboard">
            {user?.role === "ADMIN" ? "Overview" : "My account"}
          </Link>
          <Link to="/bookings">My bookings</Link>
          {user?.role === "ADMIN" && <Link to="/admin">Admin workspace</Link>}
        </nav>
        <div className="account-menu">
          <span className="account-email">{user?.email}</span>
          <span className="role-pill">{user?.role}</span>
          <button
            className="logout-button"
            type="button"
            onClick={handleLogout}
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="workspace-main">
        <Outlet />
      </main>
      <footer className="workspace-footer">
        Gather · For nights worth remembering
      </footer>
    </div>
  );
}
