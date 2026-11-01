import { Link, useLocation } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Kicker, PageShell } from "@/components/yearbook/ui";
import { useStore } from "@/lib/store";

/**
 * Gate for the pages that only make sense with an account. The sample yearbook
 * stays readable for everyone; everything that reads or writes somebody's own
 * class goes through here.
 */
export function RequireAccount({ what, children }: { what: string; children: ReactNode }) {
  const { state } = useStore();
  const location = useLocation();

  if (state.signedIn) return <>{children}</>;

  const redirect = location.href;

  return (
    <main className="pb-20">
      <PageShell className="max-w-xl pt-16 md:pt-20">
        <Kicker>Private page</Kicker>
        <h1 className="mt-2 font-serif text-4xl leading-tight">{what}</h1>
        <p className="mt-3 text-muted-foreground">
          This page belongs to you and your classmates only — nothing here is public.
        </p>
        <EmptyState
          className="mt-8"
          icon={<Lock className="h-7 w-7" strokeWidth={1.5} />}
          title="Sign in to open your book"
          body="Sign in with the email you joined with, or create an account and start a class of your own."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link to="/auth" search={{ redirect }}>
                  Sign in
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/classes/$classId" params={{ classId: "riverside-2023" }}>
                  Browse the sample book
                </Link>
              </Button>
            </div>
          }
        />
      </PageShell>
    </main>
  );
}

/** Route helper: `component: gate("Your class list", MyClasses)`. */
export function gate(what: string, Page: ComponentType) {
  return function GatedPage() {
    return (
      <RequireAccount what={what}>
        <Page />
      </RequireAccount>
    );
  };
}
