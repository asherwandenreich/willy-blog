import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { initAuth, ADMIN_EMAILS } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Plan from "@/lib/PlanModel";
import PlanEditor from "@/components/PlanEditor";

// What a fresh plan starts as: the end goal first, then each year working towards it, then the backups
const TEMPLATE = `Where I want to be by 2031
Career:
School:
Money:
Personal:

2027
Milestones:
Next step:

2028
Milestones:
Next step:

2029
Milestones:
Next step:

2030
Milestones:
Next step:

2031
Milestones:
Next step:

Backup plans (if X doesn't happen, I do Y)
-
`;

// Willy's 5-year plan: private, admins only, saved as he types (linked from his profile's home)
export default async function PlanPage() {
  const session = await (await initAuth()).api.getSession({ headers: await headers() });
  if (!session || !ADMIN_EMAILS.includes(session.user.email)) redirect("/");
  await dbConnect();
  const plan = await Plan.findOne().lean<{ body?: string; updatedAt?: Date }>();

  return (
    <main className="w-full max-w-2xl mx-auto px-4 pb-16">
      <Link href="/profile" className="mt-6 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <span aria-hidden>←</span> Profile
      </Link>
      <h1 className="mt-4 mb-1 text-4xl font-bold">5-year plan</h1>
      <p className="mb-6 text-sm text-zinc-500">Only admins can see this page.</p>
      <PlanEditor body={plan ? plan.body ?? "" : TEMPLATE} savedAt={plan?.updatedAt?.toISOString()} />
    </main>
  );
}
