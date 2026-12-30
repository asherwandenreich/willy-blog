import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError } from "better-auth/api";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { cache } from "react";
import dbConnect from "./mongoose";
import { NAME_MAX } from "./names";

export const ADMIN_EMAILS = ["willvtran@gmail.com", "asherwandenreich@gmail.com"];
// Willy's account on the site, the only one that can give or take admin and delete accounts (the backend's Users panel).
// willvtran@gmail.com has no account here.
export const OWNER_EMAIL = "asherwandenreich@gmail.com";

// Every admin check on the site goes through this. Admins are the ADMIN_EMAILS (always, and the Users panel can't demote
// them, so nobody gets locked out) plus anyone given the admin flag in the backend's Users panel.
export const isAdmin = (user?: { email: string; admin?: boolean | null }) =>
    !!user && (ADMIN_EMAILS.includes(user.email) || user.admin === true);

// What the Users panel can make an account. A friend gets the apps on the profile (SAT, shopping, calories, wardrobe,
// Instagram) with their own data in them (memberSession in lib/admin.ts), and is a plain user everywhere else.
export const ROLES = ["user", "friend", "admin"] as const;
export type Role = (typeof ROLES)[number];
export const roleOf = (user?: { email: string; admin?: boolean | null; friend?: boolean | null }): Role =>
    isAdmin(user) ? "admin" : user?.friend === true ? "friend" : "user";

// Display names: trimmed, single-spaced, 1 to NAME_MAX characters. Checked here, where every sign-up and name change
// lands, so it holds however the name is sent (anyone can call the auth API directly, not just the site's forms).
function cleanName(name: unknown) {
    const n = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
    if (!n || n.length > NAME_MAX) throw new APIError("BAD_REQUEST", { message: `Names need 1 to ${NAME_MAX} characters` });
    return n;
}

async function createAuth() {
    const mongooseInstance = await dbConnect();
    const client = mongooseInstance.connection.getClient();
    const instance = betterAuth({
        database: mongodbAdapter(client.db()),
        emailAndPassword: { enabled: true },
        // stay signed in on this browser for 30 days, renewed whenever you visit
        session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
        // The role flags. input: false means sign-up and update-user refuse them, so only the server (the Users tab) sets them.
        user: { additionalFields: {
            admin: { type: "boolean", defaultValue: false, input: false },
            friend: { type: "boolean", defaultValue: false, input: false },
        } },
        // ADMIN_EMAILS are admin by email and emails aren't verified, so nobody may sign up with one of them:
        // otherwise whoever registers it first becomes an admin. Other admins are given the flag on the Users tab.
        databaseHooks: {
            user: {
                create: {
                    before: async (user) => {
                        if (ADMIN_EMAILS.includes(user.email.toLowerCase())) return false;
                        return { data: { ...user, name: cleanName(user.name) } };
                    },
                },
                // other updates (a new password, say) don't touch the name
                update: { before: async (user) => (user.name === undefined ? undefined : { data: { ...user, name: cleanName(user.name) } }) },
            },
        },
});
    
        return instance;
    }

// Set up once per server and reused: every page needs it, some more than once.
let auth: ReturnType<typeof createAuth> | undefined;
export function initAuth() {
    return auth ??= createAuth().catch((e) => {
        auth = undefined; // try again on the next request
        throw e;
    });
}

// Who's signed in, or null. Asked once per page view however many components want to know, and answered without the
// database when the browser sent no sign-in cookie, which is nearly every visitor.
export const getSession = cache(async () => {
    const sent = await headers();
    return getSessionCookie(sent) ? (await initAuth()).api.getSession({ headers: sent }) : null;
});
