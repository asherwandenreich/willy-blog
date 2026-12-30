import { ViewTransition } from "react";
import Link from "next/link";
import { getSession, roleOf, OWNER_EMAIL } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Inbox from "@/lib/InboxModel";
import SignInForm from "@/components/SignInForm";
import PostForm from "@/components/PostForm";
import MessageForm from "@/components/MessageForm";
import ReviewButtons from "@/components/ReviewButtons";
import ShoppingList, { type ShoppingItem } from "@/components/ShoppingList";
import ShoppingItemModel from "@/lib/ShoppingModel";
import ProfileHeader from "@/components/ProfileHeader";
import Post, { DEFAULT_AUTHOR, visible } from "@/lib/PostModel";
import { profileTab, profileTabs } from "@/lib/profileTabs";
import Backend from "@/components/Backend";
import BlogTimeline, { type TimelinePost } from "@/components/BlogTimeline";
import Section from "@/components/Section";
import { requestBlog } from "./actions";

// Your own page: you, then your blogs in a timeline
async function Home({ user, admin }: { user: { name: string; email: string; createdAt: Date }; admin: boolean }) {
  await dbConnect();
  // ponytail: posts only record the author's name, so two people with the same name see each other's (public) blogs here.
  // Save the author's account id on posts if that ever matters. null: posts from before authors were recorded, all Willy's.
  const names = user.email === OWNER_EMAIL ? [user.name, DEFAULT_AUTHOR, null] : [user.name];
  const posts = await Post.find({ author: { $in: names }, ...visible(admin) }).sort({ date: -1 }).select("id title date adminOnly").lean<TimelinePost[]>();
  return (
    <div className="mx-auto max-w-6xl px-4">
      <ProfileHeader name={user.name} email={user.email} admin={admin} blogs={posts.length}
        joined={new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })} />
      <h2 className="border-t border-zinc-200 py-3 text-center text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">Blogs</h2>
      {posts.length ? (
        <BlogTimeline posts={posts} />
      ) : (
        <p className="py-10 text-center text-sm text-zinc-500">
          No blogs yet. <Link href={admin ? "/post" : "/profile?tab=contribute"} className="underline underline-offset-4">Write one</Link>
        </p>
      )}
    </div>
  );
}

type Request = { _id: unknown; name: string; email: string; title: string; summary?: string; content: string[]; createdAt: Date };

// Admins: blog requests from visitors, oldest first
async function BlogRequests() {
  await dbConnect();
  const requests = (await Inbox.find({ kind: "blog" }).sort({ createdAt: 1 }).lean()) as Request[];
  return (
    <Section title="Blog requests" about="Blogs visitors wrote for the site. Publish puts one up under their name.">
      {requests.length === 0 && <p className="text-zinc-500">Nothing to review right now.</p>}
      <ul className="flex flex-col gap-4">
        {requests.map((r) => (
          <li key={String(r._id)} className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
            <p className="mb-4 break-words text-sm leading-snug">
              {r.name} · {r.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              <span className="block text-zinc-500">{r.email}</span>
            </p>
            <h2 className="text-xl">{r.title}</h2>
            {r.summary && <p className="mt-1 italic text-zinc-600 dark:text-zinc-400">{r.summary}</p>}
            <div className="mt-3 flex flex-col gap-3 whitespace-pre-wrap leading-relaxed">
              {r.content.map((p, i) => <p key={i}>{p}</p>)}
            </div>
            <ReviewButtons id={String(r._id)} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

// Admins and friends: their shopping list (the component sorts it into "to buy" and "checked off")
async function loadShopping(owner: string | null): Promise<ShoppingItem[]> {
  await dbConnect();
  type Doc = { _id: unknown; text: string; price?: number; link?: string; done?: boolean; createdAt: Date; doneAt?: Date };
  const docs = (await ShoppingItemModel.find({ owner }).lean()) as unknown as Doc[];
  return docs.map((i) => ({
    id: String(i._id), text: i.text, price: i.price ?? undefined, link: i.link || undefined,
    done: Boolean(i.done), createdAt: i.createdAt.getTime(), doneAt: i.doneAt?.getTime(),
  }));
}

export default async function Profile({ searchParams }: PageProps<"/profile">) {
  const session = await getSession();
  if (!session) return <main><SignInForm /></main>;

  const role = roleOf(session.user), admin = role === "admin";
  const current = profileTab(profileTabs(role), (await searchParams).tab);

  const shopping = current === "shopping" ? await loadShopping(admin ? null : session.user.id) : [];

  if (current === "backend") return <ViewTransition key="backend" exit="page-out" default="none"><Backend owner={session.user.email === OWNER_EMAIL} /></ViewTransition>;
  return (
    // back from Backend, it waits for that to fade out first
    <ViewTransition key={current} enter={{ "from-backend": "page-late", default: "none" }} default="none">
    <main className="page-in flex-1 pb-10">
      {current === "" && <Home user={session.user} admin={admin} />}
      {current === "contribute" && (
        <Section title="Contribute a blog" about="Write it here and Willy will look it over before it goes up.">
          <PostForm postBlog={requestBlog} request />
        </Section>
      )}
      {current === "message" && <Section title="Send a message" about="It goes straight to Willy."><MessageForm /></Section>}
      {current === "requests" && <BlogRequests />}
      {current === "shopping" && <Section title="Shopping"><ShoppingList items={shopping} /></Section>}
    </main>
    </ViewTransition>
  );
}
