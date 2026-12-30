"use client";

import { useState } from "react";
import Link from "next/link";
import NameForm from "./NameForm";
import PasswordForm from "./PasswordForm";
import SignOutButton from "./SignOutButton";
import { btn } from "./Section";

// The top of your profile: who you are, your numbers, and the buttons. Edit profile opens the name and password forms.
export default function ProfileHeader({ name, email, joined, blogs, admin }: { name: string; email: string; joined: string; blogs: number; admin: boolean }) {
  const [editing, setEditing] = useState(false);
  return (<>
    <header className="flex flex-col items-center gap-3 py-10 text-center">
      <h1 className="max-w-full break-words text-3xl">{name}</h1>
      <p className="flex gap-6 text-sm">
        <span>{blogs} {blogs === 1 ? "blog" : "blogs"}</span>
        <span>joined {joined}</span>
      </p>
      <p className="max-w-full break-words text-sm text-zinc-500">{email}</p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <button type="button" className={btn} aria-expanded={editing} onClick={() => setEditing(!editing)}>Edit profile</button>
        {admin && <Link href="/plan" className={btn}>5-year plan</Link>}
        <SignOutButton />
      </div>
    </header>
    {editing && (
      <div className="page-in mb-8 rounded-2xl border border-zinc-200 px-5 pt-5 dark:border-zinc-800">
        <NameForm name={name} />
        <PasswordForm />
      </div>
    )}
  </>);
}
