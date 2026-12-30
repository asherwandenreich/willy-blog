import { getSession, isAdmin } from "@/lib/auth";
import { loadProjects } from "@/lib/projects";
import ProjectCard from "@/components/ProjectCard";

export default async function Projects() {
  const [session, projects] = await Promise.all([getSession(), loadProjects()]);
  const admin = isAdmin(session?.user);

  return (
    <main className="page-in w-full max-w-2xl mx-auto px-4 pb-10">
      <h1 className="mt-10 mb-6 text-4xl font-bold">Projects</h1>
      <ul className="flex flex-col gap-3">
        {projects.map((p) => <ProjectCard key={p.key} project={p} admin={admin} />)}
      </ul>
    </main>
  );
}
