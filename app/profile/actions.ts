"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { initAuth, isAdmin, ADMIN_EMAILS, OWNER_EMAIL } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Inbox from "@/lib/InboxModel";
import Post from "@/lib/PostModel";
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

// Willy only: give an account admin or take it away (the Users tab). The ADMIN_EMAILS can't be changed here.
export async function setAdmin(userId: string, value: boolean) {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    if (session?.user.email !== OWNER_EMAIL) throw new Error("Unauthorized");
    const ctx = await (await initAuth()).$context;
    const user = await ctx.internalAdapter.findUserById(String(userId));
    if (!user || ADMIN_EMAILS.includes(user.email)) throw new Error("That account can't be changed");
    await ctx.internalAdapter.updateUser(user.id, { admin: value === true });
    revalidatePath("/profile");
}
