import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { FormField } from "../../components/auth/FormField";
import { getAuthErrorMessage } from "./auth-errors";
import { register } from "./auth.api";

export function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState("");
  const mutation = useMutation({
    mutationFn: register,
    onSuccess: (user) => {
      navigate("/login", {
        replace: true,
        state: { registered: true, email: user.email },
      });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setValidationError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setValidationError("Use at least 8 characters for your password.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setValidationError("Password must be 72 bytes or fewer.");
      return;
    }
    if (password !== confirmPassword) {
      setValidationError("Those passwords don’t match yet.");
      return;
    }
    mutation.mutate({ email: email.trim(), password });
  }

  return (
    <AuthLayout
      eyebrow="Join the guest list"
      title="Make room for more memories."
      description="Create an account and keep all your plans in one place."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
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
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <FormField
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Type your password again"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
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
          {mutation.isPending ? "Creating your account…" : "Create account"}
          {!mutation.isPending && <span aria-hidden="true">→</span>}
        </button>
      </form>
      <p className="privacy-note">
        By joining, you agree to keep your account details private and secure.
      </p>
    </AuthLayout>
  );
}
