"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "@/lib/auth-client";
import styles from "./login.module.css";

const GENERIC_ERROR = "Something went wrong. Please try again.";

function messageFor(status?: number) {
  if (status === 401) return "Email or password is incorrect.";
  if (status === 403) return "This account is not allowed to sign in yet.";
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  return GENERIC_ERROR;
}

const icon = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function PenIcon() {
  return (
    <svg {...icon} className={styles.pen}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  );
}

export default function LoginForm({ initialError }: { initialError: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" });
  const [error, setError] = useState(initialError);
  const [pending, setPending] = useState<"email" | "google" | null>(null);

  // Re-enable the buttons if the user comes back from Google with the Back button.
  useEffect(() => {
    const reset = () => setPending(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = {
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "" : "Enter a valid email address.",
      password: password ? "" : "Enter your password.",
    };
    setFieldErrors(errors);
    setError("");
    if (errors.email || errors.password) return;

    setPending("email");
    try {
      const result = await signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(messageFor(result.error.status));
        setPending(null);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection.");
      setPending(null);
    }
  }

  async function handleGoogle() {
    setError("");
    setPending("google");
    try {
      const result = await signIn.social({
        provider: "google",
        callbackURL: "/dashboard",
        errorCallbackURL: "/login",
      });
      if (result.error) {
        setError(messageFor(result.error.status));
        setPending(null);
      }
    } catch {
      setError("Could not reach the server. Check your connection.");
      setPending(null);
    }
  }

  return (
    <>
      {error && <p className={styles.alert} role="alert">{error}</p>}

      <button type="button" className={`${styles.btn} ${styles.google}`} onClick={handleGoogle} disabled={pending !== null}>
        {pending === "google" ? (
          <span className={styles.spinner} />
        ) : (
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
            <path fill="#FBBC05" d="M10.4 28.7a14.5 14.5 0 0 1 0-9.4l-7.8-6.1a24 24 0 0 0 0 21.6z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.9l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
          </svg>
        )}
        Sign in with Google
      </button>

      <div className={styles.or}>or use your email</div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <label htmlFor="email">Email</label>
        <div className={styles.field}>
          <PenIcon />
          <input id="email" type="email" autoComplete="email" placeholder="Enter your email" value={email}
            onChange={(e) => setEmail(e.target.value)} aria-invalid={!!fieldErrors.email} />
        </div>
        {fieldErrors.email && <small className={styles.hint}>{fieldErrors.email}</small>}

        <label htmlFor="password">Password</label>
        <div className={styles.field}>
          <PenIcon />
          <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password"
            placeholder="Enter your password" value={password}
            onChange={(e) => setPassword(e.target.value)} aria-invalid={!!fieldErrors.password} />
          <button type="button" className={styles.peek} onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}>
            <svg {...icon}>
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
              {!showPassword && <path d="M3 3l18 18" />}
            </svg>
          </button>
        </div>
        {fieldErrors.password && <small className={styles.hint}>{fieldErrors.password}</small>}

        <button type="submit" className={`${styles.btn} ${styles.primary}`} disabled={pending !== null}>
          {pending === "email" && <span className={styles.spinner} />}
          {pending === "email" ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </>
  );
}
