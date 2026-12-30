"use server";

import { revalidatePath } from "next/cache";
import { memberSession } from "@/lib/admin";
import dbConnect from "@/lib/mongoose";
import ShoppingItem from "@/lib/ShoppingModel";
import { cleanLink, parsePrice } from "@/lib/shopping";

// Admins and friends: edits to the shopping list on /profile?tab=shopping. Returns whose list it is (see lib/admin.ts).

async function owner() {
    const member = await memberSession();
    if (!member) throw new Error("Unauthorized");
    await dbConnect();
    return member.owner;
}

const refresh = () => revalidatePath("/profile");

export type ShoppingFields = { text: string; price: string; link: string };

// Price and link are optional; one that can't be read is just left off
export async function addShoppingItem(f: ShoppingFields) {
    const own = await owner();
    const text = typeof f?.text === "string" ? f.text.trim().slice(0, 200) : "";
    if (!text) throw new Error("Item required");
    await ShoppingItem.create({ owner: own ?? undefined, text, price: parsePrice(f.price), link: cleanLink(f.link) });
    refresh();
}

export async function setShoppingItemDone(id: string, done: boolean) {
    const own = await owner();
    await ShoppingItem.updateOne({ _id: String(id), owner: own }, done ? { $set: { done: true, doneAt: new Date() } } : { $set: { done: false }, $unset: { doneAt: 1 } });
    refresh();
}

export async function deleteShoppingItem(id: string) {
    const own = await owner();
    await ShoppingItem.deleteOne({ _id: String(id), owner: own });
    refresh();
}

// "Clear" under Checked off: removes everything already bought
export async function clearCheckedShoppingItems() {
    const own = await owner();
    await ShoppingItem.deleteMany({ done: true, owner: own });
    refresh();
}
