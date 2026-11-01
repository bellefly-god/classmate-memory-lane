import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Kicker } from "@/components/yearbook/ui";

type ResetSearch = { token?: string | undefined };

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search: Record<string, unknown>): ResetSearch => ({
    token: typeof search["token"] === "string" ? search["token"] : undefined,
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Choose a new password | OurYearbook" },
      { name: "description", content: "Set a new password for your OurYearbook account." },
    ],
  }),
  component: ResetPassword,
});

const MIN_PASSWORD = 10;

function ResetPassword() {
  const { token } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for your password.`);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setError("");
    setState("busy");
    try {
      const { resetPasswordFn } = await import("@/lib/api");
      const result = await resetPasswordFn({ data: { token, password } });
      if (!result.ok) {
        setError(result.error);
        setState("idle");
        return;
      }
      setState("done");
    } catch {
      setError("Could not reach the server. Please try again.");
      setState("idle");
    }
  };

  if (!token) {
    return (
      <main className="flex min-h-[calc(100vh-3.5rem)] items-start justify-center px-4 py-16 sm:px-8">
        <div className="w-full max-w-md">
          <Kicker>Account</Kicker>
          <h1 className="mt-2 font-serif text-4xl leading-tight">This link is incomplete</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            The address is missing its reset token. Open the link from the email exactly as it
            arrived, or ask for a fresh one.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/forgot-password">
              <ArrowLeft /> Ask for a new link
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  if (state === "done") {
    return (
      <main className="flex min-h-[calc(100vh-3.5rem)] items-start justify-center px-4 py-16 sm:px-8">
        <div className="w-full max-w-md">
          <Kicker>Account</Kicker>
          <h1 className="mt-2 font-serif text-4xl leading-tight">Password changed</h1>
          <div className="mt-6 border border-border bg-card p-6">
            <KeyRound className="h-5 w-5 text-accent" />
            <p className="mt-3 font-serif text-xl">You're the only one who knows it now</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Every device that was signed in has been signed out, so nobody keeps access with the
              old password. Sign in again with the new one.
            </p>
            <Button asChild className="mt-5">
              <Link to="/auth">
                Sign in <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] items-start justify-center px-4 py-16 sm:px-8">
      <div className="w-full max-w-md">
        <Kicker>Account</Kicker>
        <h1 className="mt-2 font-serif text-4xl leading-tight">Choose a new password</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The link works once and expires an hour after it was sent. Pick something you'll still
          recognise next year.
        </p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          <div>
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5"
              autoComplete="new-password"
              required
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              At least {MIN_PASSWORD} characters. A short sentence works well.
            </p>
          </div>
          <div>
            <Label htmlFor="new-password-confirm">Confirm new password</Label>
            <Input
              id="new-password-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1.5"
              autoComplete="new-password"
              required
            />
          </div>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={state === "busy"}>
            {state === "busy" ? "Saving…" : "Save new password"} <ArrowRight />
          </Button>
          <p className="text-center text-sm">
            <Link
              to="/forgot-password"
              className="text-muted-foreground underline underline-offset-4"
            >
              The link expired — send another
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
