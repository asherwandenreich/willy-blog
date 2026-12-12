import { Bone } from "@/components/Skeleton";

// The mist the river fades in over (the same gradient as components/RiverBackground.tsx), and the My Blogs button
export default function Loading() {
  return (
    <main role="status" aria-label="Loading" className="relative flex-1">
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_62%,#a9c7bf_0%,#d9e0da_75%)] dark:bg-[radial-gradient(120%_80%_at_50%_62%,#1a3a40_0%,#0a0a0a_75%)]" />
      <Bone className="fixed bottom-[8svh] left-1/2 h-8 w-24 -translate-x-1/2 rounded-full bg-white/40 dark:bg-white/20" />
    </main>
  );
}
