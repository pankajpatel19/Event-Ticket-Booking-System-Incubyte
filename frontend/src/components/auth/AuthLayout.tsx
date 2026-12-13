import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="auth-page">
      <div className="auth-brand-row">
        <Link className="brand-mark" to="/" aria-label="Gather home">
          <span className="brand-icon" aria-hidden="true">
            g
          </span>
          <span>gather</span>
        </Link>
        <span className="brand-note">A better night starts here</span>
      </div>
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-heading">
          <p className="eyebrow">{eyebrow}</p>
          <h1 id="auth-title">{title}</h1>
          <p className="auth-description">{description}</p>
        </div>
        {children}
        <div className="auth-footer">{footer}</div>
      </section>
      <p className="auth-bottom-note">Made for nights worth remembering.</p>
    </main>
  );
}
