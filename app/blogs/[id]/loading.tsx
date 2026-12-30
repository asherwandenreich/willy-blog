import { Bone, Lines } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main role="status" aria-label="Loading" className="wait w-full max-w-2xl mx-auto px-4 pb-10">
      <p className="mt-6 -mb-4 text-sm text-zinc-500">← Back to blogs</p>
      <Bone className="mt-10 mb-2 h-10 w-2/3" />
      <Bone className="mb-6 h-4 w-40" />
      <div className="flex flex-col gap-6"><Lines n={4} /><Lines n={5} /><Lines n={3} /></div>
    </main>
  );
}
