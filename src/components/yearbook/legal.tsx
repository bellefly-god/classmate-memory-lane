import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Kicker } from "./ui";

export type LegalSection = { heading: string; body: ReactNode };

/**
 * Shared shell for the two pages that have to be readable more than pretty:
 * privacy and terms. Same paper, same type scale, no cards — a plain document.
 */
export function LegalPage({
  kicker,
  title,
  updated,
  intro,
  sections,
  footer,
}: {
  kicker: string;
  title: string;
  updated: string;
  intro: ReactNode;
  sections: LegalSection[];
  footer?: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-[860px] px-4 pb-24 pt-12 sm:px-6 md:px-8 md:pt-16">
      <Kicker>{kicker}</Kicker>
      <h1 className="mt-2 font-serif text-4xl leading-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">
        Last updated {updated}
      </p>
      <div className="mt-6 max-w-2xl text-sm leading-relaxed text-muted-foreground">{intro}</div>

      <ol className="mt-10 space-y-9">
        {sections.map((section, index) => (
          <li key={section.heading} className="border-t border-border pt-6">
            <div className="flex items-baseline gap-3">
              <span className="font-serif text-sm text-accent">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="font-serif text-xl leading-snug sm:text-2xl">{section.heading}</h2>
            </div>
            <div className="mt-3 space-y-3 pl-7 text-sm leading-relaxed text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-4 [&_li]:list-disc [&_strong]:font-medium [&_strong]:text-foreground">
              {section.body}
            </div>
          </li>
        ))}
      </ol>

      {footer ? (
        <div className="mt-12 border-t border-border pt-6 text-sm text-muted-foreground">
          {footer}
        </div>
      ) : null}

      <p className="mt-10 text-xs text-muted-foreground">
        <Link to="/" className="underline underline-offset-4 hover:text-foreground">
          Back to OurYearbook
        </Link>
      </p>
    </main>
  );
}
