import { Bone, Lines } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main role="status" aria-label="Loading" className="wait w-full max-w-2xl mx-auto px-4 pb-10">
      <h1 className="mt-10 mb-6 text-4xl font-bold">Projects</h1>
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <Bone className="aspect-[3/1] rounded-none" />
            <div className="p-5"><Lines /><Bone className="mt-4 h-8 w-20 rounded-full" /></div>
          </div>
        ))}
      </div>
    </main>
  );
}
