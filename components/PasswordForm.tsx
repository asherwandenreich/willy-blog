"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import PasswordInput from "./PasswordInput";

const field = "w-64 max-w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2";
const EMPTY = { current: "", next: "", again: "" };

// On /profile: change your own password. The server checks the current one and the new one's length (better-auth).
export default function PasswordForm() {
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState(EMPTY);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [done, setDone] = useState(false);

    function toggle() {
        setOpen(!open);
        setValue(EMPTY);
        setError("");
        setDone(false);
    }

    async function save(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (value.next !== value.again) return setError("The new passwords don't match.");
        setSaving(true);
        const { error } = await authClient.changePassword({ currentPassword: value.current, newPassword: value.next, revokeOtherSessions: true })
            .catch(() => ({ error: { message: "Couldn't reach the server. Try again." } }));
        setSaving(false);
        if (error) return setError(error.message || "Couldn't change your password.");
        toggle();
        setDone(true);
    }

    if (!open) return (
        <div className="mb-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={toggle} className="rounded-full px-5 py-2 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-950">
                Change password
            </button>
            {done && <span role="status" className="text-sm text-zinc-500">Password changed.</span>}
        </div>
    );

    return (
        <form onSubmit={save} className="mb-8 flex flex-col items-start gap-2">
            <h2 className="text-sm font-bold">Change password</h2>
            <PasswordInput placeholder="Current password" className={field} value={value.current} onChange={(current) => setValue({ ...value, current })} />
            <PasswordInput placeholder="New password" className={field} value={value.next} onChange={(next) => setValue({ ...value, next })} />
            <PasswordInput placeholder="New password again" className={field} value={value.again} onChange={(again) => setValue({ ...value, again })} />
            <p className="text-xs text-zinc-500">At least 8 characters. Your other devices get signed out.</p>
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <div className="flex gap-2">
                <button type="submit" disabled={saving || !value.current || !value.next || !value.again}
                    className="rounded-full px-5 py-2 bg-black dark:bg-white text-white dark:text-black hover:opacity-80 disabled:opacity-40">
                    {saving ? "Saving..." : "Save"}
                </button>
                <button type="button" onClick={toggle} disabled={saving} className="rounded-full px-5 py-2 border border-zinc-200 dark:border-zinc-800 hover:opacity-80">Cancel</button>
            </div>
        </form>
    );
}
