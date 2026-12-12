"use client";

import { useEffect, useState } from "react";

// The home page's loading screen: a spider lily's stamens slowly turning until the field is ready. It sits under
// the top bar and lets clicks through, so the rest of the site is never out of reach while the flowers load.
export default function LilyLoader({ done = false }: { done?: boolean }) {
    const [gone, setGone] = useState(false);
    useEffect(() => { // if the scene never turns up (a dropped download, no WebGL), show the page without it
        const giveUp = setTimeout(() => setGone(true), 12000);
        return () => clearTimeout(giveUp);
    }, []);
    if (gone) return null;
    return (
        <div
            role="status"
            onTransitionEnd={() => done && setGone(true)}
            className={`pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-white dark:bg-black
                transition-opacity duration-500 ${done ? "opacity-0" : "opacity-100"}`}
        >
            <svg viewBox="-50 -50 100 100" className="h-28 w-28 motion-safe:animate-spin [animation-duration:6s]" aria-hidden>
                {Array.from({ length: 6 }, (_, i) => {
                    const a = (i / 6) * Math.PI * 2;
                    // rounded so the server and browser write identical numbers
                    const at = (r: number, turn: number) => [Math.cos(turn) * r, Math.sin(turn) * r].map((n) => n.toFixed(2));
                    const end = at(26, a);
                    const bend = at(17, a + 0.6);
                    return (
                        <g key={i}>
                            <path d={`M0 0 Q${bend[0]} ${bend[1]} ${end[0]} ${end[1]}`} fill="none" stroke="#c81e2c" strokeWidth="1.6" strokeLinecap="round" />
                            <circle cx={end[0]} cy={end[1]} r="1.8" fill="#c81e2c" className="motion-safe:animate-pulse" />
                        </g>
                    );
                })}
                <circle r="4" fill="#9e1020" />
            </svg>
            <p className="text-sm text-zinc-500 motion-safe:animate-pulse">growing lilies…</p>
        </div>
    );
}
