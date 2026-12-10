"use client";

import { signIn, signOut } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { SpinnerIcon } from "@/app/components/Icons";

const MESSAGES: Record<string, string> = {
  disabled:
    "Your account has been disabled. You cannot use the application. Contact the Founder or Head of IT.",
  deleted:
    "This account has been removed from the application. Contact the Founder or Head of IT if this is unexpected.",
  DISABLED:
    "Your account has been disabled. You cannot sign in. Contact the Founder or Head of IT.",
  DELETED:
    "This account has been deleted or does not exist. Contact the Founder or Head of IT.",
  "password-changed": "Your password was changed. Sign in with your new password.",
  LOCKED: "Too many failed attempts for this account. Wait 15 minutes, then try again.",
  INVALID: "Incorrect username or password.",
  DEFAULT_PASSWORD:
    "That default password has been disabled for security. Contact the Founder or Head of IT to reset your password.",
  MISSING: "Enter both username and password.",
  ERROR: "Something went wrong. Try again.",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const err = searchParams.get("error");
    if (err === "disabled" || err === "deleted" || err === "password-changed") {
      setError(MESSAGES[err]);
      signOut({ redirect: false });
    }
  }, [searchParams]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!username || !password) {
      setError(MESSAGES.MISSING);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });

      if (res?.error) {
        // Only the retired-default case gets its own message; everything else stays
        // generic so the form does not reveal which usernames exist.
        setError(
          res.error === "DEFAULT_PASSWORD" || res.error === "LOCKED" ? MESSAGES[res.error] : MESSAGES.INVALID
        );
        setLoading(false);
        return;
      }

      router.replace("/dashboard");
    } catch {
      setError(MESSAGES.ERROR);
      setLoading(false);
    }
  }

  return (
    <main className="login-shell grid min-h-screen grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel: the website's bold capital line over a light one, in paper on burgundy */}
      <section className="login-panel flex flex-col justify-between gap-10 px-6 py-8 sm:px-10 lg:min-h-screen lg:px-14 lg:py-12" aria-label="Luxaeon Spaces">
        <p className="login-rise font-display text-[0.98rem] font-bold uppercase [word-spacing:0.08em]">Luxaeon Spaces</p>

        <div>
          <h2
            className="login-rise font-display text-[clamp(2.6rem,6vw,5rem)] font-bold uppercase leading-[0.98] tracking-[-0.015em] [word-spacing:0.1em]"
            style={{ "--rise-delay": "60ms" } as React.CSSProperties}
          >
            Business OS
          </h2>
          <div className="login-rule mt-6 max-w-[22rem]" aria-hidden="true" />
          <p
            className="login-rise mt-6 max-w-[26ch] font-sans text-[clamp(1.25rem,2vw,1.6rem)] font-light leading-snug"
            style={{ "--rise-delay": "120ms" } as React.CSSProperties}
          >
            Projects, people and money, in one place.
          </p>
        </div>

        <p className="hidden text-sm opacity-75 lg:block">For Luxaeon staff. Accounts are set up by the Founder or Head of IT.</p>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="login-rise w-full max-w-sm" style={{ "--rise-delay": "160ms" } as React.CSSProperties}>
          <h1 className="border-b border-rule-strong pb-4 font-display text-[2rem] font-semibold leading-tight text-ink">Sign in</h1>

          <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium text-ink-2">
                Username
              </label>
              <input
                id="login-username"
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={!!error || undefined}
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-ink-2">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPw ? "text" : "password"}
                  className="input pr-16"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  aria-invalid={!!error || undefined}
                  aria-describedby={error ? "login-error" : undefined}
                />
                <button
                  type="button"
                  className="absolute right-1 top-1/2 -translate-y-1/2 px-2.5 py-1.5 text-sm font-medium text-burgundy underline-offset-4 hover:underline"
                  onClick={() => setShowPw((v) => !v)}
                  aria-pressed={showPw}
                  aria-controls="login-password"
                >
                  {showPw ? "Hide" : "Show"}
                  <span className="visually-hidden"> password</span>
                </button>
              </div>
            </div>

            {error && (
              <p id="login-error" role="alert" className="login-error px-3 py-2.5 text-sm text-ink">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} aria-busy={loading} className="btn-primary w-full disabled:cursor-not-allowed">
              {loading ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <SpinnerIcon />
                  Signing in
                </span>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <p className="mt-6 border-t border-rule pt-4 text-sm text-muted">
            Forgot your password? Ask the Founder or Head of IT to reset it.
          </p>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="login-shell min-h-screen" aria-busy="true" />}>
      <LoginForm />
    </Suspense>
  );
}
