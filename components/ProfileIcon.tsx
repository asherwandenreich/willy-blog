// Small Notion-style line icons for the profile sidebar (app/profile/page.tsx), one per ?tab= value.
// New tab: add its drawing here (16×16, stroked). A tab without one gets the plain page icon.

const ICONS: Record<string, React.ReactNode> = {
    // Home: a house
    "": <path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h3V9.5h2V13h3V6.5" />,
    // Blog requests: an inbox tray
    requests: <><path d="M2.5 9.5 4.2 3.5h7.6l1.7 6v3h-11z" /><path d="M2.5 9.5h3l1 1.5h3l1-1.5h3" /></>,
    // College: a graduation cap
    college: <><path d="M1.5 6 8 3l6.5 3L8 9z" /><path d="M4.5 7.6v2.9c0 1 1.6 2 3.5 2s3.5-1 3.5-2V7.6M14.5 6v3.5" /></>,
    // SAT: an answer sheet with a bubble filled in
    sat: <><circle cx="4" cy="4.5" r="1.7" /><circle cx="4" cy="11.5" r="1.7" fill="currentColor" /><path d="M8.5 4.5h5M8.5 11.5h5" /></>,
    // Shopping: a cart
    shopping: <><path d="M1.5 2.5h2l1.6 7.5h7l1.4-5.5H4.3" /><circle cx="6" cy="12.8" r="0.9" /><circle cx="11.5" cy="12.8" r="0.9" /></>,
    // Calories: an apple
    calories: <path d="M8 5.2C6.6 4 3 4.2 3 7.8c0 2.8 2 5.7 3.6 5.7.6 0 .9-.3 1.4-.3s.8.3 1.4.3C11 13.5 13 10.6 13 7.8 13 4.2 9.4 4 8 5.2zM8 5.2C8 3.7 8.8 2.5 10.2 2.2" />,
    // Wardrobe: a clothes hanger
    wardrobe: <path d="M6.3 4.5a1.7 1.7 0 1 1 2.5 1.5c-.5.3-.8.6-.8 1.1L1.8 11.2c-.5.4-.3 1.3.4 1.3h11.6c.7 0 .9-.9.4-1.3L8 7.1" />,
    // Instagram: a camera
    instagram: <><rect x="2.5" y="2.5" width="11" height="11" rx="3" /><circle cx="8" cy="8" r="2.6" /><path d="M11.2 4.8h.01" /></>,
    // Rustbreeder: a sprout
    rustbreeder: <path d="M8 13.5V7.5M8 9.5C8 6.5 6 5 2.5 5 2.5 8 4.5 9.5 8 9.5zM8 7.5c0-3 2-4.5 5.5-4.5 0 3-2 4.5-5.5 4.5z" />,
    // Backend: a server rack
    backend: <><rect x="2.5" y="2.5" width="11" height="4.5" rx="1" /><rect x="2.5" y="9" width="11" height="4.5" rx="1" /><path d="M5 4.75h.01M5 11.25h.01" /></>,
    // Contribute a blog: a pencil
    contribute: <path d="M10.5 2.5l3 3-8 8h-3v-3zM9 4l3 3" />,
    // Send a message: a speech bubble
    message: <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" />,
};

// Fallback: a page with a folded corner
const PAGE = <path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3" />;

export default function ProfileIcon({ tab }: { tab: string }) {
    return (
        <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
            className="h-4 w-4 shrink-0 opacity-70">
            {ICONS[tab] ?? PAGE}
        </svg>
    );
}
