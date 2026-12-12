import UiMenu from "./UiMenu";
import NavLink from "./NavLink";
import { box } from "./navBox";
import { getSession, ADMIN_EMAILS } from "@/lib/auth";

async function Nav() {
  // Wardrobe only shows for admins (its page and actions check again, so hiding it is just tidiness).
  // Posting a blog is a button beside My Blogs on /blogs.
  const session = await getSession();
  const admin = !!session && ADMIN_EMAILS.includes(session.user.email);
  return (
    <header className="sticky top-0 z-20 bg-white dark:bg-black border-b border-zinc-200 dark:border-zinc-800">
      <UiMenu />
      {/* the home page puts its title here (components/HomeTitle.tsx) */}
      <div id="nav-title" className="absolute left-14 top-1/2 -translate-y-1/2" />
      <nav className="flex flex-wrap justify-center gap-1 items-center pl-36 pr-4 sm:px-36 py-1.5">
        <NavLink href="/">Home</NavLink>
        <NavLink href="/blogs">Blogs</NavLink>
        <NavLink href="/projects">Projects</NavLink>
        <NavLink href="/rustbreeder">Rustbreeder</NavLink>
        {/* private log: only an admin sees the link (the page checks again) */}
        {admin && <NavLink href="/calories">Calories</NavLink>}
        {admin && <NavLink href="/wardrobe">Wardrobe</NavLink>}
        {admin && <NavLink href="/followback">Instagram</NavLink>}
        {/* plain <a>: /sat is a route handler serving a standalone page, not a React page */}
        {admin && <a href="/sat" className={box}>SAT</a>}
        <NavLink href="/calendar">Calendar</NavLink>
        <NavLink href="/profile">Profile</NavLink>
      </nav>
    </header>
  );
}

export default Nav;
