import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Kicker } from "@/components/yearbook/ui";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Reset your password | OurYearbook" },
      { name: "description", content: "Ask for a password reset link by email." },
    ],
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "off" | "error">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      setState("error");
      return;
    }
    setState("busy");
    setError("");
    try {
      const { requestPasswordResetFn } = await import("@/lib/api");
      const result = await requestPasswordResetFn({ data: { email: email.trim() } });
      if (!result.ok) {
        setError(result.error);
        setState("error");
        return;
      }
      setState(result.reason === "email-off" ? "off" : "sent");
    } catch {
      setError("Could not reach the server. Please try again.");
      setState("error");
    }
  };

  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] items-start justify-center px-4 py-16 sm:px-8">
      <div className="w-full max-w-md">
        <Kicker>Account</Kicker>
        <h1 className="mt-2 font-serif text-4xl leading-tight">Forgot your password?</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Enter the email you signed up with. If the account exists we'll send a link that works
          for one hour.
        </p>

        {state === "sent" ? (
          <div className="mt-8 border border-border bg-card p-6">
            <Mail className="h-5 w-5 text-accent" />
            <p className="mt-3 font-serif text-xl">Check your inbox</p>
            <p className="mt-2 text-sm text-muted-foreground">
              If <span className="font-medium text-foreground">{email}</span> belongs to an
              account, the reset link is on its way. It can only be used once.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link to="/auth">
                <ArrowLeft /> Back to sign in
              </Link>
            </Button>
          </div>
        ) : state === "off" ? (
          <div className="mt-8 border border-accent/50 bg-accent/10 p-6">
            <p className="font-serif text-xl">Email isn't switched on yet</p>
            <p className="mt-2 text-sm text-muted-foreground">
              This build has no outgoing mail configured, so a reset link can't be delivered. If
              you're locked out, the account can't be recovered right now.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link to="/auth">
                <ArrowLeft /> Back to sign in
              </Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <Label htmlFor="reset-email">Email</Label>
              <Input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5"
                autoComplete="email"
                required
              />
            </div>
            {state === "error" ? (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" size="lg" className="w-full" disabled={state === "busy"}>
              {state === "busy" ? "Sending…" : "Send reset link"} <ArrowRight />
            </Button>
            <p className="text-center text-sm">
              <Link to="/auth" className="text-muted-foreground underline underline-offset-4">
                Back to sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
