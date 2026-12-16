import UiMenu from "./UiMenu";
import NavLink from "./NavLink";
import { getSession } from "@/lib/auth";

async function Nav() {
  // Everything personal (Wardrobe, Calories, SAT...) is in the profile's sidebar, app/profile/page.tsx.
  // Posting a blog is a button beside My Blogs on /blogs.
  const session = await getSession();
  // before: the bar carries on above the screen, so pulling the page down past its top shows more bar, not what's behind it
  return (
    <header data-signed-in={session ? "" : undefined} className="sticky top-0 z-20 before:absolute before:inset-x-0 before:bottom-full before:h-screen before:bg-inherit bg-white dark:bg-black border-b border-zinc-200 dark:border-zinc-800">
      <UiMenu />
      {/* the home page puts its title here (components/HomeTitle.tsx) */}
      <div id="nav-title" className="absolute left-14 top-1/2 -translate-y-1/2" />
      <nav className="flex flex-wrap justify-center gap-1 items-center pl-36 pr-4 sm:px-36 py-1.5">
        <NavLink href="/">Home</NavLink>
        <NavLink href="/blogs">Blogs</NavLink>
        <NavLink href="/projects">Projects</NavLink>
        <NavLink href="/calendar">Calendar</NavLink>
        <NavLink href="/profile" also={["/calories", "/followback", "/plan"]}>Profile</NavLink>
      </nav>
    </header>
  );
}

export default Nav;
