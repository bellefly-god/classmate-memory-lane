import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bell, Download, LogOut, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DemoNote, Kicker, PageShell } from "@/components/yearbook/ui";
import { classesOfMember, useStore } from "@/lib/store";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings & notifications | OurYearbook" },
      {
        name: "description",
        content: "Choose whether your class sends anniversary and letter reminders, and control what classmates can see.",
      },
    ],
  }),
  component: Settings,
});

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border py-5 last:border-b-0">
      <div className="max-w-md">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Settings() {
  const { state, me, actions } = useStore();
  const navigate = useNavigate();
  const myClasses = classesOfMember(state, me.id);

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ ...state, member: me, classes: myClasses }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ouryearbook-demo-export.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("Export downloaded.");
  };

  return (
    <main className="pb-20">
      <PageShell className="max-w-3xl pt-10 md:pt-14">
        <Kicker>Account</Kicker>
        <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Settings & notifications</h1>
        <p className="mt-3 text-muted-foreground">
          Two switches decide whether your class ever emails you. Both start off, on purpose.
        </p>

        <section className="mt-10 border border-border bg-card px-6">
          <div className="border-b border-border py-5">
            <p className="text-sm font-medium">Your account</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="s-name">Display name</Label>
                <Input
                  id="s-name"
                  value={me.name}
                  onChange={(e) => actions.updateProfile({ name: e.target.value })}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="s-city">City</Label>
                <Input
                  id="s-city"
                  value={me.city}
                  onChange={(e) => actions.updateProfile({ city: e.target.value })}
                  className="mt-1.5"
                />
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Demo session · {myClasses.length} class{myClasses.length === 1 ? "" : "es"} · joined{" "}
              {formatDate(me.joinedAt)}
            </p>
          </div>

          <Row
            title="Anniversary look-backs"
            description="One email a year when a memory from your class has its anniversary. Off by default; you can change the rhythm below."
          >
            <Switch
              checked={state.prefs.anniversaryEmails}
              onCheckedChange={(v) => {
                actions.updatePrefs({ anniversaryEmails: v });
                toast(v ? "Anniversary emails on (demo)." : "Anniversary emails off.");
              }}
              aria-label="Anniversary look-back emails"
            />
          </Row>

          <Row
            title="Future letter reminders"
            description="A short note when a letter written to you unlocks. The letter itself always opens in the app."
          >
            <Switch
              checked={state.prefs.letterEmails}
              onCheckedChange={(v) => {
                actions.updatePrefs({ letterEmails: v });
                toast(v ? "Letter reminders on (demo)." : "Letter reminders off.");
              }}
              aria-label="Future letter email reminders"
            />
          </Row>

          <Row
            title="Email rhythm"
            description="How often the class may email you at most. Nothing is sent in this prototype."
          >
            <select
              value={state.prefs.frequency}
              onChange={(e) =>
                actions.updatePrefs({ frequency: e.target.value as "monthly" | "quarterly" | "yearly" })
              }
              className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              aria-label="Email frequency"
            >
              <option value="monthly">At most monthly</option>
              <option value="quarterly">At most quarterly</option>
              <option value="yearly">Once a year</option>
            </select>
          </Row>

          <Row
            title="Show me in the class directory"
            description="Turning this off hides your portrait and intro. Your signed stories stay in the book."
          >
            <Switch
              checked={state.prefs.showInDirectory}
              onCheckedChange={(v) => {
                actions.updateProfile({ showInDirectory: v });
                toast(v ? "You are listed again." : "You are hidden from the directory.");
              }}
              aria-label="Show me in the class directory"
            />
          </Row>
        </section>

        <section className="mt-10 border border-border bg-card px-6">
          <Row
            title="Export your data"
            description="Download everything stored about you — profile, classes, memories, letters and preferences — as JSON."
          >
            <Button variant="outline" onClick={exportData}>
              <Download /> Export
            </Button>
          </Row>
        </section>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link to="/letters">
              <Mail /> Future letters
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/members/$memberId" params={{ memberId: me.id }}>
              <Bell /> My profile
            </Link>
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              actions.signOut();
              navigate({ to: "/auth" });
            }}
          >
            <LogOut /> Sign out
          </Button>
        </div>

        <div className="mt-8 flex items-start gap-3 border border-border bg-secondary/50 p-4 text-sm">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-muted-foreground">
            No marketing email, no reminders and no anniversary note is ever sent without one of
            these switches on. In production every send is logged with the consent that allowed it.
          </p>
        </div>

        <DemoNote className="mt-6">
          Preferences and profile edits are saved to Cloudflare D1 the moment you change them.
          Password-based sign-in, email delivery and account deletion arrive with the email backend.
        </DemoNote>
      </PageShell>

    </main>
  );
}
