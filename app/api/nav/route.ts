import { getSession, isAdmin } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Post, { visible } from "@/lib/PostModel";
import { loadProjects } from "@/lib/projects";

export type NavPreview = { blogs: { id: string; title: string }[]; projects: { key: string; name: string }[] };

// The titles in the top bar's hover panels (components/NavBar.tsx). Asked for when the mouse reaches the bar, not with
// every page, so pages that need no database (the home page) stay that way.
export async function GET() {
  const session = await getSession();
  await dbConnect();
  const [posts, projects] = await Promise.all([
    Post.find(visible(isAdmin(session?.user))).sort({ date: -1 }).limit(5).select("id title").lean<NavPreview["blogs"]>(),
    loadProjects(),
  ]);
  const preview: NavPreview = {
    blogs: posts.map(({ id, title }) => ({ id, title })),
    projects: projects.map(({ key, name }) => ({ key, name })),
  };
  // private: admins get admin-only titles, so only their own browser may keep it
  return Response.json(preview, { headers: { "Cache-Control": "private, max-age=30" } });
}
