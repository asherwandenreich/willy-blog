"use client";

import { useState } from "react";
import { setAdmin } from "@/app/profile/actions";

// Make admin / Remove admin on a row of the Users tab
export default function AdminButton({ id, admin }: { id: string; admin: boolean }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);

    async function toggle() {
        if (admin && !confirm("Take admin away from this account?")) return;
        setBusy(true);
        setError(false);
        try {
            await setAdmin(id, !admin); // the list refreshes itself afterwards
        } catch {
            setError(true);
        }
        setBusy(false);
    }

    return (
        <span className="flex items-center gap-2">
            <button type="button" disabled={busy} onClick={toggle}
                className="rounded-full px-3 py-1 text-sm border border-zinc-200 dark:border-zinc-800 hover:opacity-80 disabled:opacity-50">
                {admin ? "Remove admin" : "Make admin"}
            </button>
            {error && <span className="text-sm text-red-600 dark:text-red-400">Something went wrong.</span>}
        </span>
    );
}
