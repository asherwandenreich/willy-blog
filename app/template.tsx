"use client";

import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

// These fill the whole screen, over the top bar too, so they come in as one picture (.cover in app/globals.css). They
// have no loading.tsx, on purpose: without one, the page you're on stays up until they're ready.
const COVERS = ["/wardrobe", "/rustbreeder"];

// A template is made afresh for each page (a layout isn't), so this is where the page you're leaving gets to animate
// out: .page-out in app/globals.css. The new page brings itself in (.page-in).
export default function Template({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter={COVERS.includes(usePathname()) ? "cover" : "none"} exit="page-out" default="none">{children}</ViewTransition>;
}
