import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import type { CSSProperties } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** Inline stagger delay for a revealed element: `style={revealDelay(2)}`. */
export function revealDelay(index: number, step = 70): CSSProperties | undefined {
  if (index <= 0) return undefined;
  return { "--reveal-delay": `${Math.min(index, 6) * step}ms` } as CSSProperties;
}

/**
 * One-shot scroll reveal for `[data-reveal]` blocks.
 *
 * Rules that keep it honest:
 *  - nothing on screen at mount is hidden, so the first screen reads as
 *    finished rather than as a page waiting for an animation;
 *  - the observer and the scroll sweep are module singletons, so client-side
 *    navigation cannot strand an element in its hidden state;
 *  - a scroll sweep catches anything the observer skipped (anchor jumps, a
 *    fast fling, restored scroll positions) — content must never stay blank;
 *  - under `prefers-reduced-motion: reduce` (or without IntersectionObserver)
 *    this does nothing at all and the CSS keeps everything visible.
 */
let observer: IntersectionObserver | null = null;
let sweepBound = false;

const reveal = (node: Element) => {
  node.classList.add("is-visible");
  observer?.unobserve(node);
};

const pending = () =>
  Array.from(document.querySelectorAll<HTMLElement>(".will-animate:not(.is-visible)"));

function bindSweep() {
  if (sweepBound || typeof window === "undefined") return;
  sweepBound = true;

  let frame = 0;
  const sweep = () => {
    frame = 0;
    const limit = window.innerHeight * 0.95;
    for (const node of pending()) {
      if (node.getBoundingClientRect().top < limit) reveal(node);
    }
  };
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(sweep);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
}

export function useScrollReveal() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia(REDUCED).matches) return;
    if (!("IntersectionObserver" in window)) return;

    observer ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) reveal(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );

    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-reveal-ready])"),
    );
    const viewport = window.innerHeight;

    for (const node of nodes) {
      node.dataset["revealReady"] = "true";
      if (node.getBoundingClientRect().top < viewport * 0.92) {
        node.classList.add("is-visible");
        continue;
      }
      node.classList.add("will-animate");
      observer.observe(node);
    }

    bindSweep();
  }, [pathname]);
}
