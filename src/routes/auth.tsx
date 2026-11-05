import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Kicker, Photo } from "@/components/yearbook/ui";
import { useStore } from "@/lib/store";
import { photos } from "@/lib/yearbook-data";
import { PRIMARY_SAMPLE_ID } from "@/lib/sample-books";

type AuthSearch = { redirect?: string | undefined; error?: string | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
    error: typeof search["error"] === "string" ? search["error"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in | OurYearbook" },
      {
        name: "description",
        content: "Sign in to your class yearbook, or create an account to start one.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

const MIN_PASSWORD = 10;

function oauthErrorText(code: string): string {
  const map: Record<string, string> = {
    unconfigured: "That sign-in method is not set up yet.",
    unsupported: "That sign-in method is not supported.",
    oauth_denied: "Sign-in was cancelled.",
    state_mismatch: "Security check failed. Please try again.",
    pkce_missing: "Security token expired. Please try again.",
    token_failed: "Could not complete sign-in. Please try again.",
    account_failed: "Could not create account. Please try again.",
    rate_limited: "Too many sign-in attempts. Wait a few minutes and try again.",
  };
  return map[code] || "Something went wrong. Please try again.";
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function AuthPage() {
  const { state, actions } = useStore();
  const navigate = useNavigate();
  const { redirect, error: urlError } = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(urlError ? oauthErrorText(urlError) : "");
  const [busy, setBusy] = useState(false);

  const done = () => {
    if (redirect && redirect.startsWith("/") && !redirect.startsWith("//")) {
      // Full navigation so the new session cookie is used by the next SSR pass.
      window.location.assign(redirect);
      return;
    }
    navigate({ to: "/classes" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (mode === "signup") {
      if (password.length < MIN_PASSWORD) {
        setError(`Use at least ${MIN_PASSWORD} characters for your password.`);
        return;
      }
      if (password !== confirm) {
        setError("The two passwords don't match.");
        return;
      }
    } else if (!password) {
      setError("Enter your password.");
      return;
    }

    setBusy(true);
    const result =
      mode === "signup"
        ? await actions.signUp(email.trim(), password, name.trim() || undefined)
        : await actions.signIn(email.trim(), password);
    setBusy(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast(mode === "signup" ? "Account created. Welcome in." : "Signed in. Welcome back.");
    done();
  };

  return (
    <main className="grid min-h-[calc(100vh-3.5rem)] lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden lg:block">
        <img
          src={photos.study}
          alt="Classmates studying together"
          className="cover-drift absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#12180f]/85 via-[#12180f]/35 to-transparent" />
        <div className="relative flex h-full flex-col justify-end p-12 text-[#f6f1e6]">
          <p className="font-serif text-3xl italic leading-tight">
            “We didn't know it was the last time
            <br /> we'd all be in the same room.”
          </p>
          <p className="mt-4 text-sm text-[#f6f1e6]/70">
            Lakeside International School · Class of 2024 · sample content
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-14 sm:px-8">
        <div className="w-full max-w-md">
          <Kicker>OurYearbook</Kicker>
          <h1 className="mt-2 font-serif text-4xl leading-tight">
            {mode === "signin" ? "Welcome back to the book." : "Start a new book."}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {mode === "signin"
              ? "Your account only ever opens the classes you belong to."
              : "One account, one class book. You can create the class right after signing up."}
          </p>

          <div className="mt-6 inline-flex rounded-full border border-border p-1 text-sm">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={
                  mode === m
                    ? "rounded-full bg-primary px-4 py-1.5 text-primary-foreground"
                    : "rounded-full px-4 py-1.5 text-muted-foreground hover:text-foreground"
                }
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <div className="mt-6 grid gap-3">
            <button
              type="button"
              onClick={() => {
                window.location.href = "/api/auth/oauth/google";
              }}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <GoogleIcon className="h-4 w-4" />
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = "/api/auth/oauth/twitter";
              }}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-foreground px-4 py-2.5 text-sm font-medium text-background transition-colors hover:bg-foreground/90"
            >
              <XIcon className="h-4 w-4" />
              Continue with X
            </button>
          </div>

          <div className="relative mt-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">or continue with email</span>
            </div>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "signup" ? (
              <div>
                <Label htmlFor="name">Your name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5"
                  placeholder="How classmates know you"
                  autoComplete="name"
                />
              </div>
            ) : null}

            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5"
                autoComplete="email"
                required
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="password">Password</Label>
                {mode === "signin" ? (
                  <Link
                    to="/forgot-password"
                    className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    Forgot password?
                  </Link>
                ) : null}
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
              />
              {mode === "signup" ? (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  At least {MIN_PASSWORD} characters. A short sentence works well.
                </p>
              ) : null}
            </div>

            {mode === "signup" ? (
              <div>
                <Label htmlFor="confirm">Confirm password</Label>
                <Input
                  id="confirm"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="mt-1.5"
                  autoComplete="new-password"
                  required
                />
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"} <ArrowRight />
            </Button>
          </form>

          <div className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
            <p>
              Just looking?{" "}
              <Link
                to="/classes/$classId"
                params={{ classId: PRIMARY_SAMPLE_ID }}
                className="font-medium text-primary underline underline-offset-4"
              >
                Preview the sample yearbook
              </Link>{" "}
              — no account needed.
            </p>
            {state.signedIn ? (
              <p className="mt-3">
                You're signed in as{" "}
                <span className="font-medium text-foreground">{state.account?.email}</span>.
              </p>
            ) : null}
            <p className="mt-3 text-xs leading-relaxed">
              By creating an account you agree to the{" "}
              <Link to="/terms" className="underline underline-offset-4 hover:text-foreground">
                terms
              </Link>{" "}
              and the{" "}
              <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">
                privacy note
              </Link>
              . You need to be 16 or older to keep an account.
            </p>
          </div>

          <div className="mt-8 hidden gap-3 lg:grid lg:grid-cols-2">
            <Photo src={photos.picnic} alt="Picnic in the park" imgClassName="aspect-[4/3]" rotate="-1deg" />
            <Photo src={photos.graduation} alt="Graduation day" imgClassName="aspect-[4/3]" rotate="1deg" />
          </div>
        </div>
      </section>
    </main>
  );
}
