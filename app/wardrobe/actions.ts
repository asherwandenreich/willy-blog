"use server";

import { memberSession } from "@/lib/admin";
import dbConnect from "@/lib/mongoose";
import WardrobeItem, { CATEGORIES } from "@/lib/WardrobeModel";
import { isImageId as isId, deleteUnusedImage } from "@/lib/ImageModel";

export type Category = (typeof CATEGORIES)[number];
export type Item = {
    id: string; code: string; name: string; cat: Category; brand: string; size: string;
    color: string; value: number; notes: string; image?: string; back?: string; added: number;
};
export type ItemInput = Omit<Item, "id" | "code" | "added"> & { id?: string };

type Doc = { _id: unknown; seq: number; name: string; cat: Category; brand?: string; size?: string; color?: string; value?: number; notes?: string; image?: string | null; back?: string | null; createdAt: Date };

const toItem = (d: Doc): Item => ({
    id: String(d._id), code: `RI-${d.cat}-${String(d.seq).padStart(4, "0")}`, name: d.name, cat: d.cat,
    brand: d.brand ?? "", size: d.size ?? "", color: d.color ?? "#888888", value: d.value ?? 0, notes: d.notes ?? "", image: d.image ?? undefined, back: d.back ?? undefined,
    added: new Date(d.createdAt).getTime(),
});
const text = (s: unknown, max: number) => (typeof s === "string" ? s.slice(0, max).trim() : "");

const dropPhotos = (d: Doc, owner: string | null) => Promise.all([deleteUnusedImage(d.image, owner), deleteUnusedImage(d.back, owner)]);

// The visitor's whole wardrobe (admins share Willy's, a friend has their own) and who's signed in, or null for anyone else. The page calls it on load,
// and the login screen calls it right after signing in. Returns null rather than throwing: in production
// Next hides a server action's error message from the browser.
export async function loadWardrobe(): Promise<{ operator: string; email: string; items: Item[] } | null> {
    const member = await memberSession();
    if (!member) return null;
    await dbConnect();
    const docs = await WardrobeItem.find({ owner: member.owner }).sort({ createdAt: -1 }).lean<Doc[]>();
    return { operator: member.user.name || member.user.email, email: member.user.email, items: docs.map(toItem) };
}

// Add an item (no id) or update one (with its id). Returns it as saved.
export async function saveItem(input: ItemInput): Promise<Item> {
    const member = await memberSession();
    if (!member) throw new Error("Unauthorized");
    const name = text(input?.name, 60);
    if (!name) throw new Error("An item needs a name");
    const fields = {
        name,
        cat: (CATEGORIES as readonly string[]).includes(input.cat) ? input.cat : "TOP",
        brand: text(input.brand, 40),
        size: text(input.size, 10),
        color: typeof input.color === "string" && /^#[0-9a-f]{6}$/i.test(input.color) ? input.color : "#888888",
        value: Math.max(0, Math.min(1e7, Math.round(Number(input.value) || 0))),
        notes: text(input.notes, 300),
        image: isId(input.image) ? input.image : null,
        back: isId(input.back) ? input.back : null,
    };
    await dbConnect();
    if (input.id !== undefined) {
        if (!isId(input.id)) throw new Error("Not found");
        const old = await WardrobeItem.findOneAndUpdate({ _id: input.id, owner: member.owner }, fields).lean<Doc>();
        if (!old) throw new Error("Not found");
        await dropPhotos(old, member.owner); // whichever it no longer uses
        return toItem({ ...old, ...fields });
    }
    // ponytail: next number is the highest + 1; two adds in the same instant would clash on the unique index
    // and the second fails (a handful of people, so retry-on-conflict isn't worth it yet)
    const last = await WardrobeItem.findOne().sort({ seq: -1 }).select("seq").lean<{ seq: number }>();
    const doc = await WardrobeItem.create({ ...fields, owner: member.owner ?? undefined, seq: (last?.seq ?? 0) + 1 });
    return toItem(doc.toObject() as Doc);
}

export async function deleteItem(id: string) {
    const member = await memberSession();
    if (!member) throw new Error("Unauthorized");
    if (!isId(id)) return;
    await dbConnect();
    const old = await WardrobeItem.findOneAndDelete({ _id: id, owner: member.owner }).lean<Doc>();
    if (old) await dropPhotos(old, member.owner);
}
