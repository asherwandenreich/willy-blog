// Small pieces of the site's look, shared by the top bar (NavBar.tsx) and /profile

export const heading = "mb-4 text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400";
export const plus = "flex gap-2.5 py-0.5 text-lg leading-snug hover:text-zinc-500 dark:hover:text-zinc-400 transition-colors";
export const Plus = () => <span aria-hidden>+</span>;
// the quiet grey buttons on a profile
export const btn = "rounded-lg bg-zinc-100 px-4 py-1.5 text-sm transition-colors hover:bg-zinc-200 disabled:opacity-50 dark:bg-zinc-800 dark:hover:bg-zinc-700";

// A tab of /profile: its title and a line about it over a single column
export default function Section({ title, about, children }: { title: string; about?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-8">
      <h1 className="text-2xl">{title}</h1>
      {about && <p className="mt-1 text-sm text-zinc-500">{about}</p>}
      <div className="mt-5">{children}</div>
    </div>
  );
}
