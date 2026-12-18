import Link from "next/link";
import { getSession, isAdmin, ADMIN_EMAILS, OWNER_EMAIL } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Inbox from "@/lib/InboxModel";
import SignInForm from "@/components/SignInForm";
import SignOutButton from "@/components/SignOutButton";
import PostForm from "@/components/PostForm";
import MessageForm from "@/components/MessageForm";
import NameForm from "@/components/NameForm";
import ReviewButtons from "@/components/ReviewButtons";
import AdminButton from "@/components/AdminButton";
import CollegeHub from "@/components/CollegeHub";
import CollegeModel from "@/lib/CollegeModel";
import { COLLEGE_SEED } from "@/lib/collegeSeed";
import type { College } from "@/lib/college";
import ShoppingList, { type ShoppingItem } from "@/components/ShoppingList";
import ShoppingItemModel from "@/lib/ShoppingModel";
import ProfileShell, { type ProfileTab } from "@/components/ProfileShell";
import Backend from "@/components/Backend";
import { requestBlog } from "./actions";

const heading = "mt-10 mb-6 text-4xl font-bold";

type Request = { _id: unknown; name: string; email: string; title: string; summary?: string; content: string[]; createdAt: Date };

// Admins: blog requests from visitors, oldest first
async function BlogRequests() {
  await dbConnect();
  const requests = (await Inbox.find({ kind: "blog" }).sort({ createdAt: 1 }).lean()) as Request[];
  return (<>
    <h1 className={heading}>Blog requests</h1>
    {requests.length === 0 && <p className="text-zinc-500">Nothing to review right now.</p>}
    <ul className="flex flex-col gap-4">
      {requests.map((r) => (
        <li key={String(r._id)} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5">
          <h2 className="text-xl font-bold">{r.title}</h2>
          <p className="mb-3 text-sm text-zinc-500">
            from {r.name} ({r.email}) · {r.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </p>
          {r.summary && <p className="mb-3 italic text-zinc-600 dark:text-zinc-400">{r.summary}</p>}
          <div className="flex flex-col gap-3 whitespace-pre-wrap leading-relaxed">
            {r.content.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <ReviewButtons id={String(r._id)} />
        </li>
      ))}
    </ul>
  </>);
}

// Admins: every account, oldest first. Only Willy (OWNER_EMAIL) gets the buttons to give or take admin. The
// ADMIN_EMAILS have no button: they stay admin whatever, so nobody can lock Willy out.
async function Users({ owner }: { owner: boolean }) {
  const db = (await dbConnect()).connection.db!;
  type Doc = { _id: unknown; name: string; email: string; createdAt: Date; admin?: boolean };
  const users = await db.collection<Doc>("user").find({}, { projection: { name: 1, email: 1, createdAt: 1, admin: 1 } }).sort({ createdAt: 1 }).toArray();
  return (<>
    <h1 className={heading}>Users</h1>
    <p className="-mt-3 mb-6 text-zinc-500">{users.length} accounts</p>
    <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
      {users.map((u) => {
        const fixed = ADMIN_EMAILS.includes(u.email);
        return (
          <li key={String(u._id)} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{u.name}{(fixed || u.admin) && <span className="ml-2 rounded-full bg-zinc-100 dark:bg-zinc-900 px-2 py-0.5 text-xs text-zinc-500">admin</span>}</p>
              <p className="truncate text-sm text-zinc-500">{u.email} · joined {u.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
            </div>
            {fixed ? <span className="text-sm text-zinc-500">always admin</span> : owner && <AdminButton id={String(u._id)} admin={u.admin === true} />}
          </li>
        );
      })}
    </ul>
  </>);
}

// Admins: the college application tracker. The first visit fills it from lib/collegeSeed.ts.
async function loadColleges(): Promise<College[]> {
  await dbConnect();
  if (!(await CollegeModel.exists({}))) await CollegeModel.insertMany(COLLEGE_SEED.map((c, order) => ({ ...c, order })));
  type Doc = Omit<College, "id" | "tasks"> & { _id: unknown; tasks: (Omit<College["tasks"][number], "id"> & { _id: unknown })[] };
  const docs = (await CollegeModel.find().sort({ order: 1, createdAt: 1 }).lean()) as unknown as Doc[];
  return docs.map((c) => ({
    id: String(c._id), name: c.name, plan: c.plan || undefined, deadline: c.deadline || undefined, portal: c.portal || undefined,
    status: c.status, link: c.link || undefined, notes: c.notes || undefined,
    tasks: c.tasks.map((t) => ({ id: String(t._id), text: t.text, due: t.due || undefined, done: Boolean(t.done), details: t.details || undefined, link: t.link || undefined })),
  }));
}

// Admins: the shopping list (the component sorts it into "to buy" and "checked off")
async function loadShopping(): Promise<ShoppingItem[]> {
  await dbConnect();
  type Doc = { _id: unknown; text: string; price?: number; link?: string; done?: boolean; createdAt: Date; doneAt?: Date };
  const docs = (await ShoppingItemModel.find().lean()) as unknown as Doc[];
  return docs.map((i) => ({
    id: String(i._id), text: i.text, price: i.price ?? undefined, link: i.link || undefined,
    done: Boolean(i.done), createdAt: i.createdAt.getTime(), doneAt: i.doneAt?.getTime(),
  }));
}

export default async function Profile({ searchParams }: PageProps<"/profile">) {
  const session = await getSession();
  if (!session) return <main><SignInForm /></main>;

  const admin = isAdmin(session.user);
  // the sidebar's choices; ?tab= picks which one fills the main area. One with an href is a link to its own page instead.
  // (Hiding the private ones from visitors is just tidiness: each page checks again.)
  const rustbreeder = { tab: "rustbreeder", label: "Rustbreeder", href: "/rustbreeder" };
  const tabs: ProfileTab[] = admin ? [
    { tab: "", label: "Home" }, { tab: "requests", label: "Blog requests" }, { tab: "college", label: "College" },
    { tab: "sat", label: "SAT", href: "/sat" }, { tab: "shopping", label: "Shopping" },
    { tab: "calories", label: "Calories", href: "/calories" }, { tab: "wardrobe", label: "Wardrobe", href: "/wardrobe" },
    { tab: "instagram", label: "Instagram", href: "/followback" }, rustbreeder, { tab: "users", label: "Users" }, { tab: "backend", label: "Backend" },
  ] : [{ tab: "", label: "Home" }, { tab: "contribute", label: "Contribute a blog" }, { tab: "message", label: "Send a message" }, rustbreeder];
  const asked = (await searchParams).tab;
  const current = tabs.find((t) => t.tab === asked && !t.href)?.tab ?? "";

  const colleges = current === "college" ? await loadColleges() : [];
  const shopping = current === "shopping" ? await loadShopping() : [];
  // "today" in California, so days-left counts match the calendar on the wall
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

  return (
    <ProfileShell tabs={tabs} current={current}>
      {current === "" && (<>
        <h1 className={`${heading} mb-1`}>Welcome, {session.user.name}</h1>
        <p className="mb-8 text-sm text-zinc-500">{session.user.email}</p>
        {admin && (
          <Link href="/plan" className="mb-8 inline-flex items-center gap-2 rounded-full px-5 py-2 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-950">
            5-year plan <span aria-hidden>→</span>
          </Link>
        )}
        <NameForm name={session.user.name} />
        <SignOutButton />
      </>)}
      {current === "contribute" && (<>
        <h1 className={heading}>Contribute a blog</h1>
        <p className="-mt-3 text-zinc-500">Write it here and Willy will look it over before it goes up.</p>
        <PostForm postBlog={requestBlog} request />
      </>)}
      {current === "message" && (<>
        <h1 className={heading}>Send a message</h1>
        <MessageForm />
      </>)}
      {current === "requests" && <BlogRequests />}
      {current === "college" && <CollegeHub colleges={colleges} today={today} />}
      {current === "shopping" && <ShoppingList items={shopping} />}
      {current === "users" && <Users owner={session.user.email === OWNER_EMAIL} />}
      {current === "backend" && <Backend />}
    </ProfileShell>
  );
}
