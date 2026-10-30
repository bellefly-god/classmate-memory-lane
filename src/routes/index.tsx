import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import hero from "@/assets/class-hero.jpg";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "OurYearbook — The yearbook your class keeps writing" },
      { name: "description", content: "Create a shared digital yearbook for your class. Add memories, tell your side of the story, and revisit them for years." },
      { property: "og:title", content: "OurYearbook — The yearbook your class keeps writing" },
      { property: "og:description", content: "A shared digital yearbook for classmates, written together." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="mx-auto grid max-w-[1440px] gap-10 px-4 py-12 md:grid-cols-2 md:items-center md:px-8 md:py-20">
      <div className="animate-fade-up">
        <p className="font-hand text-2xl text-accent">Belonging · Storytelling · Revisit</p>
        <h1 className="mt-3 font-serif text-5xl leading-tight md:text-7xl">The yearbook your class keeps writing.</h1>
        <p className="mt-6 max-w-lg text-lg text-muted-foreground">
          One shared book for your class. Every classmate adds photos and their side of the story — years after graduation.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button size="lg" onClick={() => toast("Creating a class is coming in the next step (demo).")}>Create a Class Yearbook</Button>
          <Button size="lg" variant="outline" onClick={() => toast("Joining with an invite is coming in the next step (demo).")}>Join with Invite</Button>
        </div>
        <Link to="/classes/$classId" params={{ classId: "riverside-2023" }} className="mt-6 inline-block text-sm font-medium text-primary underline underline-offset-4">
          Preview a sample yearbook →
        </Link>
      </div>
      <Link to="/classes/$classId" params={{ classId: "riverside-2023" }} className="relative block rotate-1 bg-card p-3 shadow-[var(--shadow-photo)] transition-transform hover:rotate-0">
        <img src={hero} alt="Classmates watching the sunset together" width={1600} height={912} className="aspect-[4/3] w-full object-cover" />
        <div className="absolute inset-3 flex flex-col justify-end bg-gradient-to-t from-overlay/80 to-transparent p-6 text-overlay-foreground">
          <p className="font-serif text-3xl">The Days We Shared</p>
          <p className="text-sm opacity-90">Riverside High School · Class of 2023</p>
        </div>
      </Link>
    </main>
  );
}
