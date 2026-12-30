"use client";

import { useState } from "react";
import type { Role } from "@/lib/auth";
import { setRole, setPassword, deleteUser } from "@/app/profile/actions";

// Asked before giving admin, since a dropdown is easy to slip on
const GIVE_ADMIN = "They'll see your private posts, plan, wardrobe and everyone's email.";

// The role dropdown and buttons on a row of the backend's Users panel. Any admin can set a password; the rest are Willy's (owner).
// The actions check again.
export default function UserButtons({ id, name, role, owner }: { id: string; name: string; role: Role; owner: boolean }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);
    const [password, setNew] = useState(""); // the one just set, shown so it can be passed on; gone on reload

    async function run(action: () => Promise<void>, ask?: string) {
        if (ask && !confirm(ask)) return;
        setBusy(true);
        setError(false);
        try {
            await action(); // the list refreshes itself afterwards
        } catch {
            setError(true);
        }
        setBusy(false);
    }

    function newPassword() {
        // starts on a random one; type over it to pick your own
        const typed = prompt(`New password for ${name} (8 to 128 characters). This signs them out everywhere.`, crypto.randomUUID().slice(0, 13));
        if (typed === null) return;
        setNew("");
        run(async () => { await setPassword(id, typed); setNew(typed); });
    }

    const button = "rounded-lg border border-(--bk-line) px-2.5 py-1 hover:bg-(--bk-raised) disabled:opacity-50";
    return (
        <span className="flex flex-wrap items-center gap-2">
            {password && <span role="status">new password: <code className="select-all text-(--bk-accent)">{password}</code></span>}
            {error && <span className="text-red-400">something went wrong</span>}
            <button type="button" disabled={busy} className={`${button} text-(--bk-mute) hover:text-(--bk-text)`} onClick={newPassword}>
                Set password
            </button>
            {owner && <><select aria-label={`Role for ${name}`} disabled={busy} value={role} className={`${button} bg-(--bk-panel)`}
                onChange={(e) => {
                    const next = e.target.value as Role; // the dropdown itself only moves once it's saved
                    run(() => setRole(id, next), next === "admin" ? `Make ${name} an admin? ${GIVE_ADMIN}` : role === "admin" ? `Take admin away from ${name}?` : undefined);
                }}>
                <option value="user">User</option>
                <option value="friend">Friend</option>
                <option value="admin">Admin</option>
            </select>
            <button type="button" disabled={busy} className={`${button} text-red-400`}
                onClick={() => run(() => deleteUser(id), `Delete ${name}'s account and everything they saved? This can't be undone.`)}>
                Delete
            </button></>}
        </span>
    );
}
