import { headers } from "next/headers";
import { initAuth, isAdmin } from "./auth";

// The signed-in admin's session, or null for everyone else
export async function adminSession() {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    return isAdmin(session?.user) ? session : null;
}
