"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NavPreview } from "@/app/api/nav/route";
import type { Role } from "@/lib/auth";
import { setUiSetting } from "./uiSettings";
import UiMenu from "./UiMenu";
import { Lines } from "./Skeleton";
import { heading, plus, Plus } from "./Section";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; onClick?: () => void; reload?: boolean };

const LINKS = [
    { href: "/", label: "Home" },
    { href: "/blogs", label: "Blogs" },
    { href: "/projects", label: "Projects" },
    { href: "/calendar", label: "Calendar" },
    { href: "/profile", label: "Profile", also: ["/calories", "/followback", "/plan"] },
];
const SCENES: Item[] = [
    { href: "/", label: "Field", onClick: () => setUiSetting({ field: true, lilyUi: false }) },
    { href: "/", label: "Lillies", onClick: () => setUiSetting({ field: false, lilyUi: true }) },
];
const PAGES: Item[] = [
    { href: "/blogs", label: "Blogs" }, { href: "/projects", label: "Projects" }, { href: "/calendar", label: "Calendar" },
    { href: "/rustbreeder", label: "Rustbreeder" }, { href: "/profile", label: "Profile" },
];
// just tidiness: each of these pages checks for itself
const APPS: Item[] = [
    { href: "/wardrobe", label: "Wardrobe" }, { href: "/calories", label: "Calories" },
    { href: "/followback", label: "Instagram" }, { href: "/sat", label: "SAT", reload: true },
];

const FULL = 18; // rem, how far the bar rolls down (h-72 below)

// A column of the panel: a small heading over + bullets, grey lines while they load
function Column({ title, items, failed, onPick }: { title: string; items?: Item[]; failed?: boolean; onPick: () => void }) {
    return (
        <div className="min-w-0">
            <p className={heading}>{title}</p>
            {items ? (
                <ul className="page-in flex flex-col gap-1">
                    {items.map(({ href, label, onClick, reload }) => {
                        const props = {
                            href, onClick: () => { onClick?.(); onPick(); },
                            className: plus,
                            children: <><Plus /><span className="truncate">{label}</span></>,
                        };
                        return <li key={href + label}>{reload ? <a {...props} /> : <Link {...props} />}</li>;
                    })}
                </ul>
            ) : failed ? <p className="text-sm text-zinc-500">Couldn&rsquo;t load these.</p> : <div role="status" aria-label="Loading" className="wait"><Lines n={4} /></div>}
        </div>
    );
}

// What a panel holds: a line about it on the left, its lists on the right
function Panel({ title, about, children }: { title: string; about: string; children: React.ReactNode }) {
    return (
        <div className="mx-auto grid h-full max-w-6xl grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-10 px-6 pt-8">
            <div>
                <p className={heading}>{title}</p>
                <p className="max-w-xs leading-snug">{about}</p>
            </div>
            {children}
        </div>
    );
}

// The top bar: the ☰ button and the links. Hovering ☰, Home, Blogs or Projects (or tabbing to a link) rolls the bar
// down over the page to show what's inside. The links' panels are all one height, so moving between them only fades the words.
// Touch screens have no hover: there, tapping a link just goes to the page, and tapping ☰ opens its panel.
export default function NavBar({ role }: { role: Role }) {
    const path = usePathname();
    const [open, setOpen] = useState("");
    const [snap, setSnap] = useState(false); // shut at once instead of rolling up
    const [used, setUsed] = useState(false); // the lists wait for a first visit to the bar, so pages don't prefetch their links
    const [preview, setPreview] = useState<NavPreview>();
    const [failed, setFailed] = useState(false);
    const timer = useRef(0), mouse = useRef(false), clicked = useRef(""), nav = useRef<HTMLElement>(null);

    const show = (key: string) => { setSnap(false); setOpen(key); };

    // a tap anywhere else closes it (a mouse closes it by leaving)
    useEffect(() => {
        if (!open) return;
        const away = (e: PointerEvent) => !nav.current?.contains(e.target as Node) && show("");
        document.addEventListener("pointerdown", away);
        return () => document.removeEventListener("pointerdown", away);
    }, [open]);

    const close = () => { clearTimeout(timer.current); show(""); };
    // Off to another page: the panel is gone before the zoom between pages starts, and it stays shut while the mouse
    // rests on the clicked link. (The zoom makes the browser lose the mouse and find it again, which looks like a new hover.)
    const go = (href = "") => { clearTimeout(timer.current); if (mouse.current) clicked.current = href; setSnap(true); setOpen(""); };
    function hover(href: string) {
        if (href === clicked.current) return;
        clicked.current = "";
        later(panelFor(href), 100);
    }
    function wake() {
        setUsed(true);
        // the browser keeps the answer for 30 seconds (app/api/nav/route.ts); older titles stay up while newer ones load
        fetch("/api/nav").then((r) => (r.ok ? r.json() : Promise.reject())).then((p) => { setPreview(p); setFailed(false); }, () => setFailed(true));
    }
    // waits a moment, so crossing the bar on the way somewhere else doesn't open it, nor does cutting a corner close it
    function later(href: string, ms: number) {
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => show(href), ms);
    }

    const panels: Record<string, { about: string; columns: { title: string; items?: Item[] }[] }> = {
        "/": {
            about: "Spider lilies, and the way to everything else on the site.",
            columns: [{ title: "Scenes", items: SCENES }, { title: "Explore", items: PAGES }, 
                ...(role === "admin" ? [{ title: "Admin", items: [{ href: "/post", label: "Write a post" }, ...APPS] }] : role === "friend" ? [{ title: "Apps", items: APPS }] : [])],
        },
        "/blogs": {
            about: "Posts along the river, newest first.",
            columns: [{ title: "Latest blogs", items: preview?.blogs.map((b) => ({ href: `/blogs/${b.id}`, label: b.title })) }],
        },
        "/projects": {
            about: "Things I've built, for hackathons and for fun.",
            columns: [{ title: "Projects", items: preview?.projects.map((p) => ({ href: `/projects#${p.key}`, label: p.name })) }],
        },
    };
    // only ☰ has a panel on narrow screens: the lists don't fit
    const panelFor = (key: string) => (key === "menu" || (panels[key] && matchMedia("(min-width: 640px)").matches) ? key : "");
    const stay = () => clearTimeout(timer.current);
    const tall = open === "menu" ? 10 : open ? FULL : 0; // rem
    const ease = snap ? "duration-0" : "duration-500 ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:transition-none";
    // the words are cut off at the bar's edge as it rolls
    const roll = `absolute inset-x-0 top-full h-72 transition-[clip-path,opacity] ${ease}`, cut = { clipPath: `inset(0 0 ${FULL - tall}rem)` };

    return (
        <nav
            ref={nav}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") { mouse.current = true; wake(); } }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") { mouse.current = false; later("", 200);
                if (e.clientY >= e.currentTarget.getBoundingClientRect().bottom || e.clientY <= 0) clicked.current = ""; // really gone, not just lost
            } }}
            onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close()}
            onKeyDown={(e) => e.key === "Escape" && close()}
        >
            {/* catches the mouse over the whole panel from the moment it opens, so a quick move can't outrun the roll and close it */}
            {open && <div aria-hidden className="absolute inset-x-0 top-full" style={{ height: `${tall}rem` }} onPointerEnter={stay} />}
            <div aria-hidden style={{ height: `${tall}rem` }} className={`absolute inset-x-0 top-full transition-[height] ${ease} pointer-events-none bg-white dark:bg-black border-b border-zinc-200 dark:border-zinc-800`} />

            <button
                type="button"
                aria-label="UI options"
                aria-expanded={open === "menu"}
                aria-controls="ui-menu"
                onPointerEnter={(e) => e.pointerType === "mouse" && hover("menu")}
                // a click after hovering keeps it open; a tap or Enter toggles
                onClick={() => { stay(); show(mouse.current || open !== "menu" ? "menu" : ""); }}
                className="absolute left-4 sm:left-[6px] top-1/2 -translate-y-1/2 after:absolute after:-inset-2 flex h-7 w-7 items-center justify-center"
            >
                {/* over the middle of the profile sidebar's icons; the bars turn upright while it's open */}
                <span className={`flex flex-col gap-[3px] transition-transform duration-300 ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:transition-none ${open === "menu" ? "rotate-90" : ""}`}>
                    {[0, 1, 2].map((i) => <span key={i} className="h-px w-3 bg-current" />)}
                </span>
            </button>
            {/* a shorter panel: the switches right under the button, what they do on the far side */}
            <div id="ui-menu" inert={open !== "menu"} onPointerEnter={stay} style={cut} className={`${roll} ${open === "menu" ? "opacity-100" : "pointer-events-none opacity-0"}`}>
                <div className="flex justify-between gap-6 px-[22px] sm:px-3 pt-4">
                    <div><UiMenu /></div>
                    <div className="max-w-xs pt-1.5">
                        <p className={heading}>Menu</p>
                        <p className="text-sm">Pick the scene on the home page, or turn the lights off.</p>
                    </div>
                </div>
            </div>
            {/* the home page puts its title here (components/HomeTitle.tsx) */}
            <div id="nav-title" className="absolute left-14 sm:left-12 top-1/2 -translate-y-1/2" />

            <ul className="flex flex-wrap justify-center gap-x-1 sm:gap-x-4 items-center pl-36 pr-4 sm:px-36 py-1.5">
                {LINKS.map(({ href, label, also }) => {
                    const here = path === href || (href !== "/" && path.startsWith(`${href}/`)) || also?.includes(path);
                    const panel = panels[href], shown = open === href;
                    return (
                        <li key={href}>
                            <Link
                                href={href}
                                aria-current={here ? "page" : undefined}
                                onPointerEnter={(e) => e.pointerType === "mouse" && hover(href)}
                                onFocus={(e) => { if (e.target.matches(":focus-visible")) { wake(); stay(); show(panelFor(href)); } }}
                                onClick={() => go(href)}
                                className={cn("block px-2.5 py-2.5 sm:py-1.5 text-xs hover:text-zinc-500 dark:hover:text-zinc-400 transition-colors aria-[current]:underline underline-offset-4 decoration-1", shown && "text-zinc-500 dark:text-zinc-400")}
                            >
                                {label}
                            </Link>
                            {panel && (
                                <div inert={!shown} onPointerEnter={stay} style={cut} className={`${roll} ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`}>
                                    {used && (
                                        <Panel title={label} about={panel.about}>
                                            <div className={panel.columns.length > 1 ? "grid grid-cols-3 gap-6" : ""}>
                                                {panel.columns.map((c) => <Column key={c.title} {...c} failed={failed} onPick={() => go()} />)}
                                            </div>
                                        </Panel>
                                    )}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
