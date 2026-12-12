"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { box } from "./navBox";

// A link in the top bar, marked when you're on its page (or one under it, like a post under /blogs)
export default function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
    const path = usePathname();
    const here = path === href || (href !== "/" && path.startsWith(`${href}/`));
    return <Link href={href} aria-current={here ? "page" : undefined} className={box}>{children}</Link>;
}
