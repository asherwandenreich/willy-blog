"use client";

import { authClient } from "@/lib/auth-client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/PasswordInput";
import { NAME_MAX } from "@/lib/names";

interface UserType {
    email: string;
    name: string;
    password: string;
    signUp: boolean;
}

const field = "w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2";

// Sign in / sign up, shown on /profile when nobody is signed in.
function SignInForm() {
    const [user, setUser] = useState<UserType>({
        email: "",
        name: "",
        password: "",
        signUp: false,
    });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const router = useRouter();

    async function handleSignIn(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setBusy(true); // until the signed-in page replaces this one
        const { error } = await (user.signUp
            ? authClient.signUp.email({ ...user })
            // rememberMe keeps the login after the browser closes
            : authClient.signIn.email({ email: user.email, password: user.password, rememberMe: true })
        ).catch(() => ({ error: { message: "Couldn't reach the server. Try again." } }));
        if (!error) return router.refresh(); // re-render /profile, which now shows the welcome
        setError(error.message || "Something went wrong. Try again.");
        setBusy(false);
    }

    return (
            <form onSubmit={handleSignIn} className="page-in mx-auto mt-12 flex max-w-sm flex-col gap-3 rounded-2xl border-zinc-200 px-8 py-8 dark:border-zinc-800 sm:border">
                <h1 className="text-center text-3xl">{user.signUp ? "Sign up" : "Sign in"}</h1>
                <p className="mb-3 text-center text-sm text-zinc-500">Write a blog for the site or send Willy a message.</p>
                <input
                    type="email"
                    placeholder="Email"
                    aria-label="Email"
                    autoComplete="email"
                    className={field}
                    value={user.email}
                    onChange={(e) => setUser({ ...user, email: e.target.value })}
                />
                {user.signUp && (
                    <input
                        placeholder="Name"
                        aria-label="Name"
                        maxLength={NAME_MAX}
                        className={field}
                        value={user.name}
                        onChange={(e) => setUser({ ...user, name: e.target.value })}
                    />
                )}
                <PasswordInput
                    placeholder="Password"
                    className={field}
                    value={user.password}
                    onChange={(password) => setUser({ ...user, password })}
                />
                {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
                <button
                    type="submit"
                    disabled={busy}
                    className="rounded-full px-5 py-2 bg-black dark:bg-white text-white dark:text-black hover:opacity-80 disabled:opacity-50"
                >
                    {busy ? (user.signUp ? "Creating account..." : "Signing in...") : user.signUp ? "Create account" : "Sign in"}
                </button>
                <button
                    type="button"
                    className="text-sm text-zinc-500 hover:underline"
                    onClick={() => setUser({ ...user, signUp: !user.signUp })}
                >
                    {user.signUp ? "Have an account? Sign in" : "Need an account? Sign up"}
                </button>
            </form>
    );
}

export default SignInForm;
