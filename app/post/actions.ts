"use server";

import Post from "@/lib/PostModel";
import dbConnect from "@/lib/mongoose";
import { initAuth, ADMIN_EMAILS } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { isImageId, deleteUnusedImage } from "@/lib/ImageModel";
import { NAME_MAX, SUMMARY_MAX } from "@/lib/names";

export interface PostType {
    id: string;
    date: Date;
    title: string;
    content: string[];
    image?: string;
    author?: string;
    summary?: string;
    adminOnly?: boolean;
}

const oneLine = (s: unknown, max: number) => String(s ?? "").trim().replace(/\s+/g, " ").slice(0, max) || undefined;
const authorOf = (post: PostType) => oneLine(post.author, NAME_MAX);
const summaryOf = (post: PostType) => oneLine(post.summary, SUMMARY_MAX);

export async function postBlog(post: PostType) {
    const auth = await initAuth();
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session || !ADMIN_EMAILS.includes(session?.user.email)) {
        throw new Error("Unauthorized");
    }
    if (post.image !== undefined && !isImageId(post.image)) throw new Error("Bad image");
    await dbConnect();
    await Post.create({ ...post, author: authorOf(post), summary: summaryOf(post), adminOnly: post.adminOnly === true });
    revalidatePath("/blogs"); // the list is cached (and prerendered on Vercel), so refresh it to show the new post

    /* try {
        await dbConnect();
        const newPost = await Post.create(post);
        console.log(newPost);
        } catch (error) {
            console.error("Error:" + error);
        }
    */
}

// Admins: change a published post's title, text or cover image (its id and date stay the same)
export async function updatePost(post: PostType) {
    const auth = await initAuth();
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session || !ADMIN_EMAILS.includes(session.user.email)) throw new Error("Unauthorized");
    if (post.image !== undefined && !isImageId(post.image)) throw new Error("Bad image");
    const title = String(post.title ?? "").trim();
    const content = Array.isArray(post.content) ? post.content.map(String) : [];
    if (!title) throw new Error("A post needs a title");
    await dbConnect();
    const summary = summaryOf(post), author = authorOf(post);
    const unset = { ...(post.image ? {} : { image: 1 }), ...(summary ? {} : { summary: 1 }) }; // cleared fields leave the post
    const old = await Post.findOneAndUpdate({ id: String(post.id) }, {
        title, content, adminOnly: post.adminOnly === true,
        ...(post.image ? { image: post.image } : {}), ...(summary ? { summary } : {}), ...(author ? { author } : {}),
        ...(Object.keys(unset).length ? { $unset: unset } : {}),
    });
    if (!old) throw new Error("No such post");
    if (old.image !== post.image) await deleteUnusedImage(old.image);
    revalidatePath("/blogs");
    revalidatePath(`/blogs/${post.id}`);
}

// Admins: give a published post a cover image, or take it away (image undefined)
export async function setPostImage(id: string, image: string | undefined) {
    const auth = await initAuth();
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session || !ADMIN_EMAILS.includes(session.user.email)) throw new Error("Unauthorized");
    if (image !== undefined && !isImageId(image)) throw new Error("Bad image");
    await dbConnect();
    const old = await Post.findOneAndUpdate({ id: String(id) }, image ? { image } : { $unset: { image: 1 } });
    if (old?.image !== image) await deleteUnusedImage(old?.image);
    revalidatePath("/blogs");
    revalidatePath(`/blogs/${id}`);
}

export async function deletePost(id: string) {
    const auth = await initAuth();
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session || !ADMIN_EMAILS.includes(session.user.email)) {
        throw new Error("Unauthorized");
    }
    await dbConnect();
    const old = await Post.findOneAndDelete({ id });
    await deleteUnusedImage(old?.image);
    revalidatePath("/blogs");
}
