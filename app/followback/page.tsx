import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession, isAdmin } from "@/lib/auth";
import FollowBack from "@/components/FollowBack";
import { loadSnapshot } from "./actions";

export const metadata: Metadata = { title: "Instagram · willy.work" };

// Who doesn't follow back on Instagram, from Willy's data export. Admins only.
export default async function FollowBackPage() {
    const session = await getSession();
    if (!isAdmin(session?.user)) redirect("/");
    return (
        <main className="page-in w-full max-w-2xl mx-auto px-4 pb-14">
            <FollowBack initialSnapshot={await loadSnapshot()} />
        </main>
    );
}
