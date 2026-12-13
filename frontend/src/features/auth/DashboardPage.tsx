import { useAuth } from "./use-auth";

export function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  return (
    <section className="welcome-panel">
      <p className="eyebrow">
        {isAdmin ? "Administrator" : "Your Gather account"}
      </p>
      <h1>{isAdmin ? "Welcome to your workspace." : "Welcome to Gather."}</h1>
      <p>
        {isAdmin
          ? "Your administrator access is active. Event management tools will appear here in their implementation phase."
          : "You’re signed in and ready to plan your next night out. Your event and booking tools will appear here soon."}
      </p>
      <div className="welcome-user">
        <span className="welcome-avatar" aria-hidden="true">
          {user?.email.slice(0, 1).toUpperCase()}
        </span>
        <span>
          <strong>{user?.email}</strong>
          <small>{isAdmin ? "Administrator account" : "Guest account"}</small>
        </span>
      </div>
    </section>
  );
}
