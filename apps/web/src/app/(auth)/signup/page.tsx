"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthShell, SessionCheckLoader } from "@/components/AuthShell";
import { PasswordField } from "@/components/PasswordField";
import { useRedirectIfAuthenticated } from "@/hooks/useSession";
import { ApiError, authApi } from "@/services/api";

interface SignupErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;

export default function SignupPage() {
  const router = useRouter();
  const { checking } = useRedirectIfAuthenticated();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SignupErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (checking) {
    return <SessionCheckLoader label="Checking your session..." />;
  }

  function validate(): boolean {
    const errors: SignupErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errors.name = "Full name is required.";
    } else if (trimmedName.length < 2) {
      errors.name = "Full name must be at least 2 characters.";
    }

    if (!trimmedEmail) {
      errors.email = "Email address is required.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
    } else if (password.length < 8) {
      errors.password = "Password must be at least 8 characters long.";
    } else if (!PASSWORD_POLICY_REGEX.test(password)) {
      errors.password =
        "Include at least one uppercase letter, one lowercase letter, and one number.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError(null);

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      await authApi.signup({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      router.replace("/dashboard");
    } catch (error) {
      if (error instanceof ApiError) {
        setApiError(error.details ? error.details.join(" ") : error.message);
      } else {
        setApiError("Unable to create your account right now. Please try again.");
      }
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      heading="Create your account"
      subheading="Start analyzing options strategies with OptionLens"
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-emerald-400 hover:text-emerald-300"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
          >
            {apiError}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="signup-name"
            className="block text-sm font-medium text-slate-200"
          >
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mayank"
            autoComplete="name"
            disabled={submitting}
            aria-invalid={Boolean(fieldErrors.name)}
            className={`w-full rounded-lg border bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors disabled:opacity-60 ${
              fieldErrors.name
                ? "border-rose-500/70 focus:ring-rose-500/30"
                : "border-slate-700/80 focus:border-emerald-400 focus:ring-emerald-500/25"
            }`}
          />
          {fieldErrors.name ? (
            <p className="text-xs text-rose-400">{fieldErrors.name}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-email"
            className="block text-sm font-medium text-slate-200"
          >
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="mayank@example.com"
            autoComplete="email"
            disabled={submitting}
            aria-invalid={Boolean(fieldErrors.email)}
            className={`w-full rounded-lg border bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors disabled:opacity-60 ${
              fieldErrors.email
                ? "border-rose-500/70 focus:ring-rose-500/30"
                : "border-slate-700/80 focus:border-emerald-400 focus:ring-emerald-500/25"
            }`}
          />
          {fieldErrors.email ? (
            <p className="text-xs text-rose-400">{fieldErrors.email}</p>
          ) : null}
        </div>

        <PasswordField
          id="signup-password"
          label="Password"
          value={password}
          onChange={setPassword}
          placeholder="Create a strong password"
          autoComplete="new-password"
          hint="At least 8 characters with uppercase, lowercase, and a number."
          error={fieldErrors.password}
          disabled={submitting}
        />

        <PasswordField
          id="signup-confirm-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          error={fieldErrors.confirmPassword}
          disabled={submitting}
        />

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/30 border-t-slate-950" />
              Creating Account...
            </>
          ) : (
            "Create Account"
          )}
        </button>
      </form>
    </AuthShell>
  );
}
