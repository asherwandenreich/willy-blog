"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { profileTab, type ProfileTab } from "@/lib/profileTabs";
import { BackendLink } from "./BackendLink";
import ProfileIcon from "./ProfileIcon";
import Section from "./Section";
import { Lines } from "./Skeleton";

// the pages that keep the sidebar (Wardrobe, SAT and Rustbreeder fill the whole screen)
const PAGES = ["/profile", "/calories", "/followback", "/plan"];

// words that only show while the strip is wide
const reveal = "sm:opacity-0 sm:transition-opacity sm:duration-300 sm:group-hover/rail:opacity-100 sm:group-has-[:focus-visible]/rail:opacity-100 sm:[@media(hover:none)]:opacity-100";

// Puts the profile's sidebar beside those pages. It lives in app/layout.tsx rather than on the pages, so it stays put
// while they change. tabs: null when signed out, when there's no sidebar.
// It's a strip of icons, as thin as the top bar, that widens over the page to show their names while the mouse is on it
// or a key has focused it. Phones and tablets can't hover, so they always see the names.
// Tabs only change ?tab=, which loading.tsx doesn't cover, so this marks the tab and fades the old page out the moment it's
// pressed. The old one isn't removed, so a failed load brings it back. Pages of their own (an href) are only marked: they
// have a loading.tsx, or keep this page up until they're ready (app/template.tsx).
export default function ProfileFrame({ tabs, children }: { tabs: ProfileTab[] | null; children: React.ReactNode }) {
  const router = useRouter(), path = usePathname(), asked = useSearchParams().get("tab");
  const [, start] = useTransition();
  const [opening, setOpening] = useOptimistic<string | null>(null); // back to null by itself once the tab is here
  const [leaving, setLeaving] = useState<string | null>(null); // for SAT, a separate document: marked, but this page stays up until it's ready
  useEffect(() => { // coming back with the browser's Back button can restore this page as it was left
    const back = () => setLeaving(null);
    addEventListener("pageshow", back);
    // where the page was when a link got pressed, for the way it zooms out (.page-out in app/globals.css)
    const mark = () => document.documentElement.style.setProperty("--y", `${scrollY}px`);
    addEventListener("click", mark, true);
    return () => { removeEventListener("pageshow", back); removeEventListener("click", mark, true); };
  }, []);

  const on = !!tabs && PAGES.includes(path);
  const pending = on ? tabs.find((t) => t.tab === opening && !t.href) : undefined;
  const shown = opening ?? leaving ?? tabs?.find((t) => t.href === path)?.tab ?? profileTab(tabs ?? [], asked);
  return (<>
    {on && (
      <aside className="profile-aside group/rail z-[15] border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-black
        sm:fixed sm:bottom-0 sm:left-0 sm:top-[41px] sm:w-[41px] sm:overflow-x-hidden sm:overflow-y-auto sm:border-b-0 sm:border-r sm:[scrollbar-width:none]
        sm:hover:w-48 sm:has-[:focus-visible]:w-48 sm:[@media(hover:none)]:w-48">
        <nav aria-label="Profile" className="flex gap-1 overflow-x-auto p-2 sm:w-48 sm:flex-col sm:px-0">
          {[{ name: "Internal", list: tabs.filter((t) => !t.external) }, { name: "External", list: tabs.filter((t) => t.external) }].map(({ name, list }) => (
          <div key={name} role="group" aria-label={name} className="flex shrink-0 gap-1 sm:flex-col">
          {/* while the strip is thin there's no room for the label: just a line between the two groups */}
          <p aria-hidden className={`relative flex h-7 shrink-0 items-center self-center whitespace-nowrap px-3 text-xs text-zinc-500 dark:text-zinc-400 sm:self-start ${name === "External"
            ? "sm:mt-1 sm:before:absolute sm:before:left-[10px] sm:before:h-px sm:before:w-5 sm:before:bg-zinc-300 dark:sm:before:bg-zinc-700 sm:before:transition-opacity sm:group-hover/rail:before:opacity-0 sm:group-has-[:focus-visible]/rail:before:opacity-0 sm:[@media(hover:none)]:before:opacity-0" : ""}`}>
            <span className={reveal}>{name}</span>
          </p>
          {list.map(({ tab, label, href }) => {
            const url = href ?? (tab ? `/profile?tab=${tab}` : "/profile");
            const look = {
              href: url,
              "aria-current": tab === shown ? "page" as const : undefined,
              // the page you're on has a bar at its left edge (an underline on phones)
              className: `relative flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2 text-sm transition-colors sm:gap-4 sm:px-[10px]
                before:absolute before:bg-current before:transition-opacity max-sm:before:inset-x-3 max-sm:before:bottom-0.5 max-sm:before:h-px sm:before:inset-y-1.5 sm:before:left-0 sm:before:w-[1.5px] ${tab === shown
                ? "" : "before:opacity-0 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`,
              children: <><ProfileIcon tab={tab} /><span className={reveal}>{label}</span></>,
            };
            // plain <a>: /sat is a route handler serving a standalone page, not a React page
            if (href === "/sat") return <a key={tab} {...look} onClick={(e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) setLeaving(tab); }} />;
            if (tab === "backend") return <BackendLink key={tab} {...look} />; // has its own loading screen
            return (
              <Link key={tab} {...look} onNavigate={(e) => {
                e.preventDefault(); // same navigation, but in a transition this can show the progress of
                start(() => { setOpening(tab); router.push(url); });
              }} />
            );
          })}
          </div>
          ))}
        </nav>
      </aside>
    )}
    <div className={on ? "relative flex flex-1 flex-col sm:pl-[41px] sm:[@media(hover:none)]:pl-48" : "contents"}>
      {pending && <div role="status" aria-label={`Loading ${pending.label}`} className="wait absolute inset-x-0 top-0 sm:left-[41px]"><Section title={pending.tab ? pending.label : "Profile"}><Lines n={5} /></Section></div>}
      <div inert={!!pending} className={on ? `flex flex-1 flex-col ${pending ? "page-out" : ""}` : "contents"}>{children}</div>
    </div>
  </>);
}
