// Grey stand-ins shown the moment a link is pressed, while the server gets the page (the app/**/loading.tsx files).
// Each one is laid out like the page it stands in for, so nothing jumps when the real thing arrives.

import { cn } from "@/lib/utils";

export const Bone = ({ className = "" }: { className?: string }) => (
  <div className={cn("rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70 motion-safe:animate-pulse", className)} />
);

// A few lines of text, the last one cut short
export const Lines = ({ n = 3 }: { n?: number }) => (
  <div className="flex flex-col gap-2.5">
    {Array.from({ length: n }, (_, i) => <Bone key={i} className={`h-4 ${i === n - 1 ? "w-3/5" : "w-full"}`} />)}
  </div>
);

// A stack of bordered boxes with text in them
export const CardBones = ({ n = 3 }: { n?: number }) => (
  <div className="flex flex-col gap-4">
    {Array.from({ length: n }, (_, i) => <div key={i} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5"><Lines /></div>)}
  </div>
);

// The single-column pages: a title and some text
export default function PageSkeleton() {
  return (
    <main role="status" aria-label="Loading" className="wait w-full max-w-2xl mx-auto px-4 pb-10">
      <Bone className="mt-10 mb-6 h-10 w-56" />
      <Lines n={6} />
    </main>
  );
}
