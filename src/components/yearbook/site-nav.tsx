import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, Menu, Search, Settings, User, X, LogOut } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { classesOfMember, inboxLetters, isUnlocked, useStore } from "@/lib/store";
import { formatDate } from "@/lib/format";
import { PRIMARY_SAMPLE_ID, SAMPLE_BOOKS } from "@/lib/sample-books";
import { MemberAvatar } from "./avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SearchDialog } from "./search-dialog";

export function SiteNav() {
  const { state, me, actions } = useStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const myClasses = classesOfMember(state, me.id);
  // Anonymous visitors get the promoted Lakeside book. `state.classes[0]` used
  // to be the old Riverside sample because D1 orders by created_at.
  const classId = myClasses[0]?.id ?? PRIMARY_SAMPLE_ID;
  const isMine = myClasses.length > 0;

  const unread = useMemo(
    () =>
      state.signedIn
        ? inboxLetters(state, me.id).filter((l) => isUnlocked(l, state.demoNow) && !l.readAt).length
        : 0,
    [state, me.id],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const linkCls = "whitespace-nowrap text-sm text-muted-foreground transition-colors hover:text-foreground";
  const active = { className: "text-foreground font-medium" };

  const items = (
    <>
      <Link to="/" className={linkCls} activeProps={active} activeOptions={{ exact: true }} onClick={() => setOpen(false)}>
        Home
      </Link>
      <Link to="/classes" className={linkCls} activeProps={active} onClick={() => setOpen(false)}>
        {state.signedIn ? "My Classes" : "Classes"}
      </Link>
      {classId ? (
        <Link
          to="/classes/$classId"
          params={{ classId }}
          className={linkCls}
          activeProps={active}
          onClick={() => setOpen(false)}
        >
          The Yearbook
        </Link>
      ) : null}
      {classId && isMine ? (
        <Link
          to="/classes/$classId/classmates"
          params={{ classId }}
          className={linkCls}
          activeProps={active}
          onClick={() => setOpen(false)}
        >
          Classmates
        </Link>
      ) : null}
      <Link to="/letters" className={linkCls} activeProps={active} onClick={() => setOpen(false)}>
        Future Letters
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/92 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-4 px-4 sm:px-6 md:px-8">
        <Link to="/" className="shrink-0 font-hand text-2xl font-bold leading-none text-primary">
          OurYearbook
        </Link>
        <nav className="ml-6 hidden items-center gap-6 lg:flex">{items}</nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary lg:flex"
          >
            <Search className="h-4 w-4" />
            <span className="w-40 text-left">Search memories…</span>
            <kbd className="rounded border border-border bg-background px-1 text-[10px]">⌘K</kbd>
          </button>
          <button
            type="button"
            aria-label="Search"
            onClick={() => setSearchOpen(true)}
            className="text-muted-foreground hover:text-foreground lg:hidden"
          >
            <Search className="h-5 w-5" />
          </button>

          {state.signedIn ? (
            <Link
              to="/letters"
              aria-label="Future letters"
              className="relative text-muted-foreground transition-colors hover:text-foreground"
            >
              <Bell className="h-5 w-5" />
              {unread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-accent text-[9px] font-bold text-accent-foreground">
                  {unread}
                </span>
              ) : null}
            </Link>
          ) : null}

          {state.signedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Your account" className="rounded-full">
                  <MemberAvatar id={me.id} className="h-8 w-8" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-sm font-medium">{me.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {state.account?.email ?? me.headline}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/members/$memberId" params={{ memberId: me.id }}>
                    <User className="mr-2 h-4 w-4" /> My profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/settings">
                    <Settings className="mr-2 h-4 w-4" /> Settings & notifications
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await actions.signOut();
                    navigate({ to: "/" });
                  }}
                >
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <Link to="/auth">Sign in</Link>
            </Button>
          )}

          <button
            type="button"
            aria-label="Menu"
            aria-expanded={open}
            className="text-foreground lg:hidden"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open ? (
        <nav className="flex flex-col gap-4 border-t border-border bg-background px-4 py-4 lg:hidden">
          {items}
          {state.signedIn ? (
            <Link to="/settings" className={linkCls} onClick={() => setOpen(false)}>
              Settings
            </Link>
          ) : (
            <Link to="/auth" className={linkCls} onClick={() => setOpen(false)}>
              Sign in
            </Link>
          )}
        </nav>
      ) : null}

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-card/50">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between md:px-8">
        <div>
          <p className="font-hand text-2xl text-primary">OurYearbook</p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            A shared digital yearbook for one class at a time. Our public sample books contain
            fictional schools, classmates and stories with illustrative images; your own class books are private to their members.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {SAMPLE_BOOKS.map((book) => (
              <Link
                key={book.id}
                to="/classes/$classId"
                params={{ classId: book.id }}
                className="hover:text-foreground"
              >
                {book.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2 text-xs text-muted-foreground md:items-end">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/classes" className="hover:text-foreground">
              My classes
            </Link>
            <Link to="/letters" className="hover:text-foreground">
              Future letters
            </Link>
            <Link to="/settings" className="hover:text-foreground">
              Settings
            </Link>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {/* /trends stays reachable via the sitemap; deliberately not linked from the footer. */}
            <Link to="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms
            </Link>
            <span>v1.0 · since {formatDate("2026-11-01")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
