import type { Role } from "./auth";

export type ProfileTab = { tab: string; label: string; href?: string; external?: boolean };

// The profile sidebar's choices (components/ProfileFrame.tsx), the external ones under their own label: those take over
// the whole screen. ?tab= picks which one /profile shows; one with an href is a page of its own.
// (Hiding the private ones from visitors is just tidiness: each page checks again.)
const rustbreeder = { tab: "rustbreeder", label: "Rustbreeder", href: "/rustbreeder", external: true };
// Admins and friends
const internal: ProfileTab[] = [
  { tab: "shopping", label: "Shopping" }, { tab: "calories", label: "Calories", href: "/calories" }, { tab: "instagram", label: "Instagram", href: "/followback" },
];
const external: ProfileTab[] = [
  { tab: "sat", label: "SAT", href: "/sat", external: true }, rustbreeder, { tab: "wardrobe", label: "Wardrobe", href: "/wardrobe", external: true },
];
export const profileTabs = (role: Role): ProfileTab[] => role === "admin"
  ? [{ tab: "", label: "Home" }, { tab: "requests", label: "Blog requests" }, ...internal, ...external, { tab: "backend", label: "Backend", external: true }]
  : [{ tab: "", label: "Home" }, { tab: "contribute", label: "Contribute a blog" }, { tab: "message", label: "Send a message" },
    ...(role === "friend" ? [...internal, ...external] : [rustbreeder])];

// which tab /profile?tab=asked shows
export const profileTab = (tabs: ProfileTab[], asked: unknown) => tabs.find((t) => t.tab === asked && !t.href)?.tab ?? "";
