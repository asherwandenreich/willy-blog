"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { initAuth, isAdmin, ADMIN_EMAILS, OWNER_EMAIL, ROLES, type Role } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Inbox from "@/lib/InboxModel";
import Post from "@/lib/PostModel";
import FoodEntry from "@/lib/CalorieModel";
import FollowSnapshot from "@/lib/FollowSnapshotModel";
import Image from "@/lib/ImageModel";
import ShoppingItem from "@/lib/ShoppingModel";
import SupplementDay from "@/lib/SupplementDayModel";
import WardrobeItem from "@/lib/WardrobeModel";
import { SUMMARY_MAX } from "@/lib/names";

const MAX = 20000; // characters per text, so nobody can fill the database with one request

async function signedIn() {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    if (!session) throw new Error("Unauthorized");
    return { name: session.user.name, email: session.user.email };
}

async function admin() {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    if (!isAdmin(session?.user)) throw new Error("Unauthorized");
}

const text = (s: unknown) => (typeof s === "string" ? s.slice(0, MAX) : "");

export async function sendMessage(message: string) {
    const from = await signedIn();
    const body = text(message);
    if (!body.trim()) throw new Error("Empty message");
    await dbConnect();
    await Inbox.create({ kind: "message", ...from, content: [body] });
}

// Same shape postBlog takes, so the post form can send it
export async function requestBlog(post: { title: string; content: string[]; summary?: string }) {
    const from = await signedIn();
    const title = text(post?.title).slice(0, 300);
    const content = Array.isArray(post?.content) ? post.content.slice(0, 100).map(text).filter((p) => p.trim()) : [];
    const summary = text(post?.summary).trim().replace(/\s+/g, " ").slice(0, SUMMARY_MAX) || undefined;
    if (!title.trim() || !content.length) throw new Error("Empty post");
    await dbConnect();
    await Inbox.create({ kind: "blog", ...from, title, summary, content });
    revalidatePath("/profile");
}

// Admins: publish a requested blog as a post, or turn it down. Either way it leaves the review list.
export async function reviewBlog(requestId: string, approve: boolean) {
    await admin();
    await dbConnect();
    const request = await Inbox.findOneAndDelete({ _id: String(requestId), kind: "blog" });
    if (request && approve) {
        // the byline is the name they go by now (they may have changed it on their profile since asking)
        const sender = await (await (await initAuth()).$context).internalAdapter.findUserByEmail(request.email);
        await Post.create({ id: crypto.randomUUID(), date: new Date(), title: request.title, summary: request.summary || undefined, content: request.content, author: sender?.user.name || request.name });
        revalidatePath("/blogs");
    }
    revalidatePath("/profile");
}

// The account a backend Users button acts on, once the person pressing it is allowed to. Willy only (OWNER_EMAIL), unless
// anyAdmin; even then other admins only reach accounts that aren't admins. Nobody can touch the ADMIN_EMAILS.
async function target(userId: string, { anyAdmin = false } = {}) {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    const owner = session?.user.email === OWNER_EMAIL;
    if (!owner && !(anyAdmin && isAdmin(session?.user))) throw new Error("Unauthorized");
    const ctx = await (await initAuth()).$context;
    const user = await ctx.internalAdapter.findUserById(String(userId));
    if (!user || ADMIN_EMAILS.includes(user.email) || (!owner && isAdmin(user))) throw new Error("That account can't be changed");
    return { ctx, user };
}

// A friend made a plain user keeps what they saved, and finds it again if they're a friend later
export async function setRole(userId: string, role: Role) {
    const { ctx, user } = await target(userId);
    if (!ROLES.includes(role)) throw new Error("Unknown role");
    await ctx.internalAdapter.updateUser(user.id, { admin: role === "admin", friend: role === "friend" });
    revalidatePath("/profile");
}

// Deletes the account, its sign-ins and its password, and what it saved in the friends' apps, which nobody else can reach.
// Blogs and messages it sent stay.
export async function deleteUser(userId: string) {
    const { ctx, user } = await target(userId);
    const owner = String(user.id), db = (await dbConnect()).connection.db!;
    await Promise.all([
        ...[FoodEntry, SupplementDay, ShoppingItem, WardrobeItem, Image, FollowSnapshot].map((m) => m.deleteMany({ owner })),
        db.collection<{ _id: string }>("satprogress").deleteOne({ _id: owner }),
    ]);
    await ctx.internalAdapter.deleteUser(user.id);
    revalidatePath("/profile");
}

// Any admin: a new password for someone who forgot theirs. Only its hash is stored, so the old one can't be looked up.
// Signs the account out everywhere. An admin's password is Willy's to reset, or resetting his would be a way to become him.
export async function setPassword(userId: string, password: string) {
    const { ctx, user } = await target(userId, { anyAdmin: true });
    const { minPasswordLength: min, maxPasswordLength: max } = ctx.password.config;
    if (typeof password !== "string" || password.length < min || password.length > max) throw new Error("Bad password length");
    await ctx.internalAdapter.updatePassword(user.id, await ctx.password.hash(password));
    await ctx.internalAdapter.deleteUserSessions(user.id);
}
