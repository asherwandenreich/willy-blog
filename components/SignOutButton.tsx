"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { btn } from "./Section";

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
            className={btn}
            disabled={busy}
            onClick={signOut}
        >
            {busy ? "Signing out..." : "Sign out"}
        </button>
    );
}
