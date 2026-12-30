import { headers } from "next/headers";
import { initAuth, isAdmin, roleOf } from "./auth";

const current = async () => (await initAuth()).api.getSession({ headers: await headers() });

// The signed-in admin's session, or null for everyone else
export async function adminSession() {
    const session = await current();
    return isAdmin(session?.user) ? session : null;
}

// For the apps friends can use too: who's signed in and whose data they get, or null for everyone else. `owner` goes in
// every query. It's null for admins, who share the site's own data (saved without an owner), and a friend's account id
// for a friend, who only ever reaches what they saved themselves.
export async function memberSession() {
    const session = await current();
    const role = roleOf(session?.user);
    if (!session || role === "user") return null;
    return { user: session.user, owner: role === "admin" ? null : session.user.id };
}
