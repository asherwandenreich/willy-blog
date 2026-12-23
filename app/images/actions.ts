"use server";

import { headers } from "next/headers";
import { initAuth, isAdmin } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Image, { deleteUnusedImage } from "@/lib/ImageModel";

const TYPES = ["image/webp", "image/jpeg", "image/png"]; // no SVG: it can carry scripts

// Admins: store an image and get back its id (shown at /images/<id>, to admins only when sent with private=1)
export async function uploadImage(form: FormData) {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    if (!isAdmin(session?.user)) throw new Error("Unauthorized");
    const file = form.get("image");
    if (!(file instanceof File) || !TYPES.includes(file.type)) throw new Error("Not an image");
    if (file.size > 1_000_000) throw new Error("Image too large");
    await dbConnect();
    const saved = await Image.create({ data: Buffer.from(await file.arrayBuffer()), type: file.type, private: form.get("private") === "1" });
    return String(saved._id);
}

// Admins: drop an image picked while editing but then replaced, removed, or cancelled (kept if something saved still uses it)
export async function discardImage(id: string) {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    if (!isAdmin(session?.user)) throw new Error("Unauthorized");
    await dbConnect();
    await deleteUnusedImage(id);
}
