import NavBar from "./NavBar";
import { getSession, isAdmin } from "@/lib/auth";

async function Nav() {
  // Everything personal (Wardrobe, Calories, SAT...) is in the profile's sidebar, app/profile/page.tsx.
  // Posting a blog is a button beside My Blogs on /blogs.
  const session = await getSession();
  // before: the bar carries on above the screen, so pulling the page down past its top shows more bar, not what's behind it
  return (
    <header data-signed-in={session ? "" : undefined} className="sticky top-0 z-20 before:absolute before:inset-x-0 before:bottom-full before:h-screen before:bg-inherit bg-white dark:bg-black border-b border-zinc-200 dark:border-zinc-800">
      <NavBar admin={isAdmin(session?.user)} />
    </header>
  );
}

export default Nav;
