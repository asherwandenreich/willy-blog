"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BackendLink } from "./BackendLink";
import ProfileIcon from "./ProfileIcon";
import { Bone, CardBones } from "./Skeleton";

export type ProfileTab = { tab: string; label: string; href?: string };

// Laid out like the tab it stands in for
function TabSkeleton({ tab, label }: ProfileTab) {
  return (
    <div role="status" aria-label={`Loading ${label}`}>
      {tab ? <h1 className="mt-10 mb-6 text-4xl font-bold">{label}</h1> : <Bone className="mt-10 mb-6 h-10 w-72" />}
      {["requests", "college", "shopping", "sat"].includes(tab) ? <CardBones /> : (
        <div className="flex flex-col gap-3">
          <Bone className={tab ? "h-52" : "h-11 w-64"} />
          <Bone className={`h-10 w-24 rounded-full ${tab ? "self-end" : ""}`} />
        </div>
      )}
    </div>
  );
}

// /profile's sidebar and main area. Tabs only change ?tab=, which loading.tsx doesn't cover, so this marks the tab and
// puts its skeleton up the moment it's pressed. The old tab is hidden, not removed, so a failed load brings it back.
export default function ProfileShell({ tabs, current, children }: { tabs: ProfileTab[]; current: string; children: React.ReactNode }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [opening, setOpening] = useOptimistic<string | null>(null); // back to null by itself once the tab is here
  const [leaving, setLeaving] = useState<string | null>(null); // for a tab that's a separate page (SAT)
  useEffect(() => { // coming back with the browser's Back button can restore this page as it was left
    const back = () => setLeaving(null);
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);

  const pending = tabs.find((t) => t.tab === (opening ?? leaving));
  const shown = pending?.tab ?? current;
  return (
    <main className="flex-1 flex flex-col sm:flex-row">
      <aside className="profile-aside sm:w-56 shrink-0 flex sm:flex-col gap-1 p-3 border-b sm:border-b-0 sm:border-r border-zinc-200 dark:border-zinc-800 overflow-x-auto">
        {tabs.map(({ tab, label, href }) => {
          const url = href ?? (tab ? `/profile?tab=${tab}` : "/profile");
          const look = {
            href: url,
            "aria-current": tab === shown ? "page" as const : undefined,
            className: `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${tab === shown
              ? "bg-zinc-100 dark:bg-zinc-900 font-bold"
              : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 dark:hover:bg-zinc-950 dark:hover:text-zinc-100"}`,
            children: <><ProfileIcon tab={tab} />{label}</>,
          };
          // plain <a>: /sat is a route handler serving a standalone page, not a React page
          if (href === "/sat") return <a key={tab} {...look} onClick={(e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) setLeaving(tab); }} />;
          if (href) return <Link key={tab} {...look} />; // a page of its own, with its own loading.tsx
          if (tab === "backend") return <BackendLink key={tab} {...look} />; // has its own loading screen
          return (
            <Link key={tab} {...look} onNavigate={(e) => {
              e.preventDefault(); // same navigation, but in a transition this can show the progress of
              start(() => { setOpening(tab); router.push(url); });
            }} />
          );
        })}
      </aside>
      <section className="flex-1 min-w-0 px-4 sm:px-10 pb-10" aria-busy={!!pending}>
        <div className="max-w-2xl mx-auto">
          {pending && <TabSkeleton {...pending} />}
          <div hidden={!!pending}>{children}</div>
        </div>
      </section>
    </main>
  );
}
