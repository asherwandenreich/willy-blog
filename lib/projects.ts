import dbConnect from "./mongoose";
import Project from "./ProjectModel";
import type { ProjectType } from "@/app/projects/actions";

// Projects: a card each, newest first. These are the starting text; once an admin edits a project on the
// site, the saved version (matched by key) is shown instead. To add a project, add it here with a new key.
const PROJECTS: ProjectType[] = [
  {
    key: "willy-work",
    name: "willy.work",
    when: "2026 · Hack Club Stardance",
    about: "This site. A Next.js blog with a 3D spider lily field, a Lily UI, a calendar synced from Todoist, and an About page with a river you can watch the koi in.",
    links: [{ label: "Code", href: "https://github.com/asherwandenreich/willy-blog" }],
  },
  {
    key: "comp",
    name: "comp",
    when: "2026 · Congressional App Challenge",
    about: "Connects students with their school's clubs and volunteer events, and logs community service hours in one place, with a photo and a supervisor's approval for each event. Built with Aaron Pham, Branson Dang and Anthony Lai.",
    links: [{ label: "Code", href: "https://github.com/asherwandenreich/comp" }],
  },
  {
    key: "aquaplot",
    name: "AquaPlot",
    when: "2026 · IEEE OneAquaHealth Global Hackathon",
    about: "Guided stream checks for volunteers: you name the animals living in your stream, an AI checks your answer without seeing it, and published rules turn the result into a health reading for the water, people and animals nearby.",
    links: [{ label: "Code", href: "https://github.com/BabayoAP/aquaplot" }],
  },
  {
    key: "rustbreeder",
    name: "rustbreeder.py",
    when: "2026 · Hack Club Stardance",
    about: "A plant-breeding calculator for the game Rust: scores and ranks crossbred seeds and predicts offspring genetics.",
    links: [{ label: "Code", href: "https://github.com/asherwandenreich/rustbreeder.py" }],
  },
];

export async function loadProjects(): Promise<ProjectType[]> {
  await dbConnect();
  const saved = await Project.find().lean<ProjectType[]>();
  return PROJECTS.map((p) => {
    const s = saved.find((d) => d.key === p.key);
    return s ? { key: p.key, name: s.name, when: s.when ?? "", about: s.about ?? "", links: (s.links ?? []).map(({ label, href }) => ({ label, href })), image: s.image } : p;
  });
}
