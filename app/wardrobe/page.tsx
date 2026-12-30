import type { Metadata } from "next";
import Wardrobe from "@/components/Wardrobe";
import { loadWardrobe } from "./actions";
import "./wardrobe.css";

export const metadata: Metadata = { title: "Rudimentary Intelligence · willy.work" };

// Rudimentary Intelligence: wardrobe inventory. Anyone can open the page, but only an admin (Willy's wardrobe)
// or a friend (their own) gets past its login; signing in there is the same as on /profile.
export default async function WardrobePage() {
    const initial = await loadWardrobe(); // null unless an admin or friend is already signed in
    return <Wardrobe initial={initial} />;
}
