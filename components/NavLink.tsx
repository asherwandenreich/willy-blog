"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// How a link in the top bar looks: taller on phones, where it's tapped with a thumb
const box = "rounded-md px-2.5 py-2.5 sm:py-1.5 text-xs text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-900 aria-[current]:text-zinc-900 dark:aria-[current]:text-zinc-100 aria-[current]:bg-zinc-100 dark:aria-[current]:bg-zinc-900 transition-colors";

// A link in the top bar, marked when you're on its page, one under it (a post under /blogs), or one reached through it (also)
export default function NavLink({ href, also = [], children }: { href: string; also?: string[]; children: React.ReactNode }) {
    const path = usePathname();
    const here = path === href || (href !== "/" && path.startsWith(`${href}/`)) || also.includes(path);
    return <Link href={href} aria-current={here ? "page" : undefined} className={box}>{children}</Link>;
}
