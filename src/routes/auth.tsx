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

type AuthSearch = { redirect?: string | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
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

function AuthPage() {
  const { state, actions } = useStore();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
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
            Riverside High School · Class of 2023 · sample content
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
                params={{ classId: "riverside-2023" }}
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
