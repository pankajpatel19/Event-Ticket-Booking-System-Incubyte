import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../auth/use-auth";

export function EventsLayout() {
  const { user } = useAuth();

  return (
    <div className="events-shell">
      <header className="events-header">
        <Link className="brand-mark" to="/events" aria-label="Gather events">
          <span className="brand-icon" aria-hidden="true">
            g
          </span>
          <span>gather</span>
        </Link>
        <nav aria-label="Event navigation">
          <Link className="events-nav-active" to="/events">
            Explore events
          </Link>
          {user ? (
            <Link to="/dashboard">My account</Link>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </nav>
      </header>
      <Outlet />
      <footer className="workspace-footer">
        Gather · For nights worth remembering
      </footer>
    </div>
  );
}
