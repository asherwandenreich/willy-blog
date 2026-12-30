import { Bone } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main role="status" aria-label="Loading" className="wait flex-1 flex flex-col px-4 pb-4">
      <Bone className="mt-3 mb-2 h-8 w-48" />
      <div className="flex-1 grid grid-cols-7 gap-1 text-sm" style={{ gridTemplateRows: "auto repeat(5, minmax(0, 1fr))" }}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="px-1.5 pb-1 text-xs text-zinc-500">{d}</div>)}
        {Array.from({ length: 35 }, (_, i) => (
          <div key={i} className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-1.5"><Bone className="h-3 w-4 rounded" /></div>
        ))}
      </div>
    </main>
  );
}
