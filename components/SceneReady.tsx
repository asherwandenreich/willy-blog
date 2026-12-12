"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

// Put inside a <Canvas> (after everything else, inside the same Suspense): calls onReady a few frames
// after the scene first draws, so a loading screen can fade out.
export default function SceneReady({ onReady }: { onReady?: () => void }) {
    const frames = useRef(0);
    useFrame(({ invalidate }) => {
        if (++frames.current === 3) onReady?.();
        if (frames.current < 3) invalidate(); // a canvas that only draws on demand needs asking for the next one
    });
    return null;
}
