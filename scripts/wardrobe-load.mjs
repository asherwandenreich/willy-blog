// Add wardrobe items with photos in bulk. Takes a JSON list: { photo, back (optional), name, cat, brand, size, color, value, notes } makes
// a new item, { photo, code: "RI-TOP-0001" } gives an existing one its photos. Both photos are paths from the JSON file's folder.
// Only prints the plan unless --write is given, since .env points at the live site's database.
// Run: node --env-file=.env scripts/wardrobe-load.mjs items.json [--write]
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import mongoose from "mongoose";
import sharp from "sharp";

const CATEGORIES = ["TOP", "BTM", "OUT", "FTW", "ACC"]; // as in lib/WardrobeModel.ts
const [list, flag] = process.argv.slice(2);
const entries = JSON.parse(await readFile(list, "utf8"));
await mongoose.connect(process.env.MONGO_URI);
const items = mongoose.connection.collection("wardrobeitems"), images = mongoose.connection.collection("images");

// check and shrink everything before writing anything, so one bad entry can't leave half a load behind
const ready = [];
for (const e of entries) {
  const old = e.code ? await items.findOne({ seq: Number(e.code.split("-")[2]), owner: null }) : null;
  if (e.code && !old) throw new Error(`${e.code} doesn't exist`);
  if (old?.image) throw new Error(`${e.code} already has a photo, change it on the site`);
  if (!e.code && (!e.name?.trim() || !CATEGORIES.includes(e.cat))) throw new Error(`${e.photo} needs a name and a category (${CATEGORIES})`);
  // re-encoding also drops the photo's metadata, including where it was taken
  const [data, back] = await Promise.all([e.photo, e.back].map((p) => p && sharp(resolve(dirname(list), p)).rotate()
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()));
  ready.push({ e, old, data, back });
  console.log(`${e.photo} -> ${old ? `${e.code} ${old.name}` : `new ${e.cat} "${e.name}"`} (${Math.round(data.length / 1024)} KB${back ? ` + back ${Math.round(back.length / 1024)} KB` : ""})`);
}

if (flag === "--write") {
  let seq = (await items.findOne({}, { sort: { seq: -1 } }))?.seq ?? 0;
  for (const { e, old, data, back } of ready) {
    const now = new Date(), at = { createdAt: now, updatedAt: now };
    const save = async (data) => data ? String((await images.insertOne({ data, type: "image/webp", private: true, ...at })).insertedId) : null;
    const photos = { image: await save(data), back: await save(back) };
    if (old) await items.updateOne({ _id: old._id }, { $set: { ...photos, updatedAt: now } });
    else await items.insertOne({
      seq: ++seq, name: e.name.trim().slice(0, 60), cat: e.cat, brand: e.brand ?? "", size: String(e.size ?? ""), color: e.color ?? "#888888",
      value: Math.round(Number(e.value) || 0), notes: e.notes ?? "", ...photos, ...at,
    });
  }
  console.log(`Loaded ${ready.length}.`);
} else console.log("Nothing written. Add --write to load these.");
await mongoose.disconnect();
