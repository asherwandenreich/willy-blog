import Link from "next/link";
import { LABEL, timeline } from "@/lib/timeline";

export type TimelinePost = { id: string; title: string; date: Date; adminOnly?: boolean };

const line = "bg-zinc-300 dark:bg-zinc-700";

// Your blogs along a line, oldest on the left: a tall tick and a name for each month, short ticks for the weeks between,
// and each title at the end of a diagonal from the day it went up. posts: newest first.
export default function BlogTimeline({ posts }: { posts: TimelinePost[] }) {
  const { ticks, spots, above, below, width } = timeline(posts.map((p) => p.date));
  return (
    // right-to-left so that it starts scrolled to the newest; what's inside is left-to-right again
    <div dir="rtl" role="region" aria-label="Blog timeline" tabIndex={0} className="overflow-x-auto overscroll-x-contain [scrollbar-width:thin]">
      <div dir="ltr" className="relative mx-auto" style={{ width, height: above + below }}>
        <div aria-hidden className={`absolute inset-x-0 h-px ${line}`} style={{ top: above }} />
        <ol>
          {posts.map((p, i) => {
            const { x, rise, up } = spots[i], y = above + (up ? -rise : rise);
            return (
              <li key={p.id}>
                <Link href={`/blogs/${p.id}`} title={p.title} className="group">
                  <span aria-hidden className={`absolute h-px origin-left transition-colors group-hover:bg-current ${line}`}
                    style={{ left: x, top: above, width: rise * Math.SQRT2 - 6, rotate: up ? "-45deg" : "45deg" }} />
                  <span aria-hidden className="absolute z-10 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" style={{ left: x, top: above + 0.5 }} />
                  <span className="absolute -translate-y-1/2" style={{ left: x + rise + 2, top: y, maxWidth: LABEL }}>
                    <span className="line-clamp-2 break-words leading-tight underline-offset-4 group-hover:underline">{p.title}</span>
                    <span className="block whitespace-nowrap text-xs text-zinc-500 dark:text-zinc-400">
                      <time dateTime={p.date.toISOString()}>{p.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</time>
                      {p.adminOnly && " · admins only"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <div aria-hidden>
          {ticks.map(({ x, label }) => (
            <span key={x} className={`absolute w-px -translate-y-1/2 ${line} ${label ? "h-4" : "h-2"}`} style={{ left: x, top: above + 0.5 }}>
              {label && <span className="absolute left-0 top-full mt-1 whitespace-nowrap bg-background pr-1 text-xs text-zinc-500 dark:text-zinc-400">{label}</span>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
