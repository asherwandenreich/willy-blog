import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { memberSession } from "@/lib/admin";
import FollowBack from "@/components/FollowBack";
import { loadSnapshot } from "./actions";

export const metadata: Metadata = { title: "Instagram · willy.work" };

// Who doesn't follow back on Instagram, from your own data export. Admins and friends.
export default async function FollowBackPage() {
    if (!(await memberSession())) redirect("/");
    return (
        <main className="page-in w-full max-w-2xl mx-auto px-4 pb-14">
            <FollowBack initialSnapshot={await loadSnapshot()} />
        </main>
    );
}
