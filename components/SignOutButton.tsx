"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function SignOutButton() {
    const router = useRouter();
    const [busy, setBusy] = useState(false);

    async function signOut() {
        setBusy(true); // until the signed-out page replaces this one
        const { error } = await authClient.signOut().catch((error) => ({ error }));
        if (error) setBusy(false);
        else router.refresh();
    }

    return (
        <button
            type="button"
            className="rounded-full px-5 py-2 border border-zinc-200 dark:border-zinc-800 hover:opacity-80 disabled:opacity-50"
            disabled={busy}
            onClick={signOut}
        >
            {busy ? "Signing out..." : "Sign out"}
        </button>
    );
}
