import type { Metadata } from "next";
import { preload } from "react-dom";
import Rustbreeder from "@/components/Rustbreeder";
import "./rustbreeder.css";

export const metadata: Metadata = { title: "Rudimentary Intelligence – Rustbreeder · willy.work" };

export default function RustbreederPage() {
    preload("/models/lettuce/lettuce.glb", { as: "fetch", crossOrigin: "anonymous" }); // the farm waits for it, so start early
    return <Rustbreeder />;
}
