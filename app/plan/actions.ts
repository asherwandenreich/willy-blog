"use server";

import { headers } from "next/headers";
import { initAuth, ADMIN_EMAILS } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Plan from "@/lib/PlanModel";
import { PLAN_MAX } from "@/lib/plan";

// Admins: save the plan's text (the editor calls this a moment after each pause in typing). Returns when it saved.
export async function savePlan(body: string) {
    const session = await (await initAuth()).api.getSession({ headers: await headers() });
    if (!session || !ADMIN_EMAILS.includes(session.user.email)) throw new Error("Unauthorized");
    if (typeof body !== "string" || body.length > PLAN_MAX) throw new Error("Too long");
    await dbConnect();
    const saved = await Plan.findOneAndUpdate({}, { body }, { upsert: true, new: true });
    return (saved.updatedAt as Date).toISOString();
}
