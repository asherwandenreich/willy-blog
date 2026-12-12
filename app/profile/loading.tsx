import { Bone, Lines } from "@/components/Skeleton";

// No sidebar: nearly everyone lands on the sign-in form, which hasn't one
export default function Loading() {
  return (
    <main role="status" aria-label="Loading" className="w-full max-w-sm mx-auto px-4">
      <Bone className="mt-10 mb-6 h-10 w-40" />
      <Lines n={3} />
    </main>
  );
}
