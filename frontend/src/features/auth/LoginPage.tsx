import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FormField } from "../../components/auth/FormField";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { getAuthErrorMessage } from "./auth-errors";
import { useAuth } from "./use-auth";
import { login } from "./auth.api";

type LocationState = { from?: string; registered?: boolean; email?: string };

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;
  const { signIn } = useAuth();
  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState("");
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (response) => {
      signIn(response);
      navigate(state?.from ?? "/dashboard", { replace: true });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    if (!email.trim() || !password) {
      setValidationError("Enter your email and password to continue.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setValidationError("Password must be 72 bytes or fewer.");
      return;
    }
    mutation.mutate({ email: email.trim(), password });
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Your next great night awaits."
      description="Sign in to pick up where your plans left off."
      footer={
        <>
          New to Gather? <Link to="/register">Create an account</Link>
        </>
      }
    >
      {state?.registered && (
        <p className="success-message" role="status">
          Your account is ready. Sign in to continue.
        </p>
      )}
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {(validationError || mutation.isError) && (
          <p className="form-alert" role="alert">
            {validationError || getAuthErrorMessage(mutation.error)}
          </p>
        )}
        <button
          className="primary-button"
          type="submit"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? "Signing you in…" : "Sign in"}
          {!mutation.isPending && <span aria-hidden="true">→</span>}
        </button>
      </form>
      <p className="privacy-note">
        Your account details are protected and never shown to other guests.
      </p>
    </AuthLayout>
  );
}
