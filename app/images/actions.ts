"use server";

import { memberSession } from "@/lib/admin";
import dbConnect from "@/lib/mongoose";
import Image, { deleteUnusedImage } from "@/lib/ImageModel";

const TYPES = ["image/webp", "image/jpeg", "image/png"]; // no SVG: it can carry scripts

// Store an image and get back its id (shown at /images/<id>, only to its owner when sent with private=1). A friend's are always private.
export async function uploadImage(form: FormData) {
    const member = await memberSession();
    if (!member) throw new Error("Unauthorized");
    const file = form.get("image");
    if (!(file instanceof File) || !TYPES.includes(file.type)) throw new Error("Not an image");
    if (file.size > 1_000_000) throw new Error("Image too large");
    await dbConnect();
    const saved = await Image.create({ data: Buffer.from(await file.arrayBuffer()), type: file.type, private: !!member.owner || form.get("private") === "1", owner: member.owner ?? undefined });
    return String(saved._id);
}

// Drop an image picked while editing but then replaced, removed, or cancelled (kept if something saved still uses it)
export async function discardImage(id: string) {
    const member = await memberSession();
    if (!member) throw new Error("Unauthorized");
    await dbConnect();
    await deleteUnusedImage(id, member.owner);
}
