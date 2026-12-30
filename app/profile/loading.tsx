import { Bone } from "@/components/Skeleton";

// Signed in, it's your profile; signed out, the sign-in form. The top bar knows which (data-signed-in,
// components/Nav.tsx) and is already on screen, so CSS picks the one that matches.
export default function Loading() {
  return (
    <main role="status" aria-label="Loading" className="wait flex-1 px-4">
      <div className="mx-auto mt-12 flex max-w-sm flex-col gap-3 px-8 py-8 [body:has([data-signed-in])_&]:hidden">
        <Bone className="mx-auto mb-3 h-9 w-32" /><Bone className="h-11" /><Bone className="h-11" /><Bone className="h-10 rounded-full" />
      </div>
      <div className="mx-auto hidden max-w-3xl flex-col items-center gap-3 py-10 [body:has([data-signed-in])_&]:flex">
        <Bone className="h-9 w-48" /><Bone className="h-5 w-44" /><Bone className="h-5 w-40" /><Bone className="mt-1 h-8 w-64" />
      </div>
    </main>
  );
}
