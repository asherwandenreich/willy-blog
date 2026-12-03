"use client";

import { useEffect, useRef, useState } from "react";
import { savePlan } from "@/app/plan/actions";
import { PLAN_MAX } from "@/lib/plan";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

// The plan's text, saved a second after you stop typing (and when you click away). Leaving with unsaved
// text asks first.
export default function PlanEditor({ body, savedAt }: { body: string; savedAt?: string }) {
    const [text, setText] = useState(body);
    const [status, setStatus] = useState(savedAt ? `Saved ${time(savedAt)}` : "Not saved yet");
    const saved = useRef(savedAt ? body : null); // the text the database has
    const timer = useRef(0);
    const latest = useRef(0); // only the newest save gets to report back

    async function save(value: string) {
        clearTimeout(timer.current);
        if (value === saved.current) return;
        const n = ++latest.current;
        setStatus("Saving…");
        try {
            const at = await savePlan(value);
            saved.current = value;
            if (n === latest.current) setStatus(`Saved ${time(at)}`);
        } catch {
            if (n === latest.current) setStatus("Couldn't save. Are you still signed in?");
        }
    }

    function change(value: string) {
        setText(value);
        setStatus("Unsaved changes");
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => save(value), 1000);
    }

    useEffect(() => { // ask before leaving with text that isn't saved
        const warn = (e: BeforeUnloadEvent) => { if (text !== saved.current) e.preventDefault(); };
        addEventListener("beforeunload", warn);
        return () => removeEventListener("beforeunload", warn);
    }, [text]);

    return (
        <div className="flex flex-col gap-2">
            <textarea
                aria-label="5-year plan"
                value={text}
                maxLength={PLAN_MAX}
                spellCheck
                onChange={(e) => change(e.target.value)}
                onBlur={() => save(text)}
                className="min-h-[70vh] w-full resize-none rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-transparent p-5
                    leading-relaxed [field-sizing:content] focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
            />
            <p className="flex justify-between text-xs text-zinc-500" aria-live="polite">
                <span>{status}</span>
                <span>{text.length.toLocaleString()}/{PLAN_MAX.toLocaleString()}</span>
            </p>
        </div>
    );
}
