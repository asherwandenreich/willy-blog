"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import LilyLoader from "./LilyLoader";
import { useUiSettings } from "./uiSettings";
import { useDarkMode } from "./darkmode";

// Both scenes are big, so they load in their own bundles, only in the browser.
const SpiderLilyModel = dynamic(() => import("./SpiderLilyModel"), { ssr: false });
const LilyGarden = dynamic(() => import("./LilyGarden"), { ssr: false });

function Field() {
    const [ready, setReady] = useState(false);
    return (
        <>
            <div className="fixed inset-0 -z-10">
                <SpiderLilyModel onReady={() => setReady(true)} />
            </div>
            <LilyLoader done={ready} />
            <p className="fixed bottom-4 right-4 text-[0.75rem] text-white/80 [text-shadow:0_1px_3px_rgb(0_0_0/0.6)]">
                &ldquo;Spider Lily (Lycoris Radiata)&rdquo; <a href="https://skfb.ly/oJJBW" target="_blank">(Spider Lily)</a> by Osian CG is licensed under Creative Commons Attribution <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank">(CC BY 4.0)</a>
            </p>
        </>
    );
}

function Garden() {
    const [ready, setReady] = useState(false);
    return (
        <>
            <LilyGarden onReady={() => setReady(true)} />
            <LilyLoader done={ready} />
        </>
    );
}

// The home page background, picked in the ⋯ menu: the Lily UI garden, the lily field, or nothing.
// Each one shows the loading screen while it starts up, including when switching between them.
export default function LilyBackground() {
    const { field, lilyUi } = useUiSettings();
    const night = useDarkMode();
    if (lilyUi) return <Garden />;
    // a new key when day/night flips rebuilds the field, so the loading screen covers the switch
    return field ? <Field key={night ? "night" : "day"} /> : null;
}
