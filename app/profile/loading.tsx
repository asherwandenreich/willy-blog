import { Bone, CardBones, Lines } from "@/components/Skeleton";

// Signed in, the page has a sidebar; signed out, it's the sign-in form. The top bar knows which (data-signed-in,
// components/Nav.tsx) and is already on screen, so CSS picks the one that matches.
export default function Loading() {
  return (
    <main role="status" aria-label="Loading" className="flex-1 flex flex-col">
      <div className="w-full max-w-sm mx-auto px-4 [body:has([data-signed-in])_&]:hidden">
        <Bone className="mt-10 mb-6 h-10 w-40" />
        <Lines n={3} />
      </div>
      <div className="hidden flex-1 flex-col sm:flex-row [body:has([data-signed-in])_&]:flex">
        <div className="sm:w-56 shrink-0 flex sm:flex-col gap-1 p-3 border-b sm:border-b-0 sm:border-r border-zinc-200 dark:border-zinc-800 overflow-hidden">
          {[0, 1, 2].map((i) => <Bone key={i} className="h-9 w-28 sm:w-full shrink-0" />)}
        </div>
        <div className="flex-1 min-w-0 px-4 sm:px-10 pb-10">
          <div className="max-w-2xl mx-auto"><Bone className="mt-10 mb-6 h-10 w-72" /><CardBones n={2} /></div>
        </div>
      </div>
    </main>
  );
}
