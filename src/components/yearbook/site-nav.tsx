import { Link } from "@tanstack/react-router";
import { Bell, Menu, Search, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { MemberAvatar } from "./avatar";

const CLASS_ID = "riverside-2023";

const soon = (label: string) => () => toast(`${label} is coming in the next step of this prototype.`);

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const linkCls = "text-sm text-muted-foreground transition-colors hover:text-foreground";
  const items = (
    <>
      <Link to="/" className={linkCls} activeProps={{ className: "text-foreground font-medium" }} activeOptions={{ exact: true }} onClick={() => setOpen(false)}>
        Home
      </Link>
      <Link to="/classes/$classId" params={{ classId: CLASS_ID }} className={linkCls} activeProps={{ className: "text-foreground font-medium" }} onClick={() => setOpen(false)}>
        My Classes
      </Link>
      <Link to="/classes/$classId/memories/$memoryId" params={{ classId: CLASS_ID, memoryId: "last-summer" }} className={linkCls} activeProps={{ className: "text-foreground font-medium" }} onClick={() => setOpen(false)}>
        Memories
      </Link>
      <button className={`${linkCls} text-left`} onClick={soon("Classmates")}>Classmates</button>
      <button className={`${linkCls} text-left`} onClick={soon("Future Letters")}>Future Letters</button>
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto grid h-14 max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 md:flex md:px-8">
        <Link to="/" className="truncate font-hand text-2xl font-bold text-primary">
          OurYearbook
        </Link>
        <nav className="ml-8 hidden items-center gap-7 md:flex">{items}</nav>
        <div className="ml-auto flex items-center gap-3">
          <label className="hidden items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground lg:flex">
            <Search className="h-4 w-4" />
            <input placeholder="Search memories, people…" className="w-44 bg-transparent outline-none placeholder:text-muted-foreground" />
          </label>
          <button aria-label="Notifications" onClick={soon("Notifications")} className="hidden text-muted-foreground hover:text-foreground sm:block">
            <Bell className="h-5 w-5" />
          </button>
          <MemberAvatar id="emma" className="h-8 w-8" />
          <button aria-label="Menu" className="md:hidden" onClick={() => setOpen((o) => !o)}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>
      {open && <nav className="flex flex-col gap-4 border-t border-border px-4 py-4 md:hidden">{items}</nav>}
    </header>
  );
}
