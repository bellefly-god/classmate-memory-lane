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

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in | OurYearbook" },
      {
        name: "description",
        content: "Sign in to your class yearbook. No password yet — your account is keyed to your email address.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { me, actions } = useStore();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("alex@riverside.demo");
  const [name, setName] = useState(me.name);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setBusy(true);
    const ok = await actions.signIn(email.trim(), mode === "signup" ? name : undefined);
    setBusy(false);
    if (!ok) return;
    toast(mode === "signup" ? "Account ready. Welcome in." : "Signed in. Welcome back.");
    navigate({ to: "/classes" });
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
            There is no password yet: your email address identifies your account, and everything you
            add is saved to the class book in Cloudflare D1.
          </p>

          <div className="mt-6 inline-flex rounded-full border border-border p-1 text-sm">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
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
                aria-describedby={error ? "email-error" : undefined}
              />
              {error ? (
                <p id="email-error" className="mt-1.5 text-xs text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? "One moment…" : mode === "signin" ? "Continue" : "Create account"} <ArrowRight />
            </Button>
          </form>

          <div className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
            <p>
              Signed in as <span className="font-medium text-foreground">{me.name}</span> in the demo
              session.{" "}
              <button
                type="button"
                className="underline underline-offset-4 hover:text-foreground"
                onClick={() => {
                  actions.signIn("alex@riverside.demo");
                  toast("Signed in as Alex Rivera (demo).");
                  navigate({ to: "/classes" });
                }}
              >
                Keep this account
              </button>
            </p>
            <p className="mt-3">
              Just looking?{" "}
              <Link
                to="/classes/$classId"
                params={{ classId: "riverside-2023" }}
                className="font-medium text-primary underline underline-offset-4"
              >
                Preview the sample yearbook
              </Link>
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
