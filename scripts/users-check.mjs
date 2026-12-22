// Self-check for who may do what in the backend's Users panel (app/profile/actions.ts), with the real auth setup on an
// in-memory database: it never connects to MongoDB. Run: node scripts/users-check.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";

process.env.BETTER_AUTH_SECRET = "only-for-this-check-0123456789abcdef";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
const db = globalThis.testDb = { user: [], session: [], account: [], verification: [] };
globalThis.testHeaders = new Headers();

// stand-ins for Next and the database; everything else is the site's own code
const fake = {
  "next/headers": "export const headers = async () => globalThis.testHeaders;",
  "next/cache": "export const revalidatePath = () => {};",
  "better-auth/adapters/mongodb": 'import { memoryAdapter } from "better-auth/adapters/memory"; export const mongodbAdapter = () => memoryAdapter(globalThis.testDb);',
  mongoose: "export default async () => ({ connection: { getClient: () => ({ db() {} }) } });",
  model: "export default {};",
};
const root = new URL("../", import.meta.url);
registerHooks({
  resolve(id, ctx, next) {
    const name = /(^\.|@\/lib)\/mongoose$/.test(id) ? "mongoose" : /^@\/lib\/\w+Model$/.test(id) ? "model" : id;
    if (Object.hasOwn(fake, name)) return { url: new URL(`fake-${encodeURIComponent(name)}.mjs`, import.meta.url).href, shortCircuit: true };
    const local = id.startsWith("@/") ? new URL(`${id.slice(2)}.ts`, root) : /^\.\/\w+$/.test(id) && new URL(`${id}.ts`, ctx.parentURL);
    return local && existsSync(local) ? next(local.href, ctx) : next(id, ctx);
  },
  load(url, ctx, next) {
    const name = url.match(/\/fake-(.+)\.mjs$/)?.[1];
    return name ? { format: "module", source: fake[decodeURIComponent(name)], shortCircuit: true } : next(url, ctx);
  },
});

const { initAuth, OWNER_EMAIL, ADMIN_EMAILS } = await import("../lib/auth.ts");
const { setAdmin, setPassword, deleteUser } = await import("../app/profile/actions.ts");
const { api } = await initAuth();

const OLD = "old-password", NEW = "new-password";
async function join(name, change = {}) {
  const { headers, response } = await api.signUpEmail({ body: { name, email: `${name}@example.com`, password: OLD }, returnHeaders: true });
  Object.assign(db.user.find((u) => u.id === response.user.id), change);
  return { id: response.user.id, cookie: headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
}
const as = (who) => { globalThis.testHeaders = new Headers(who ? { cookie: who.cookie } : {}); };
const signIn = (name, password) => api.signInEmail({ body: { email: `${name}@example.com`, password } });
const refused = (p, why) => assert.rejects(p, { message: why });
const NO = "Unauthorized", FIXED = "That account can't be changed";

const willy = await join("willy", { email: OWNER_EMAIL });
const other = await join("other", { email: ADMIN_EMAILS.find((e) => e !== OWNER_EMAIL) });
const admin = await join("admin", { admin: true });
const admin2 = await join("admin2", { admin: true });
const friend = await join("friend");

// visitors and plain accounts: nothing, not even their own
for (const who of [null, friend]) {
  as(who);
  await refused(setPassword(friend.id, NEW), NO);
  await refused(setAdmin(friend.id, true), NO);
  await refused(deleteUser(friend.id), NO);
}

// admins: passwords of plain accounts only
for (const who of [admin, other]) {
  as(who);
  await refused(setAdmin(friend.id, true), NO);
  await refused(deleteUser(friend.id), NO);
  for (const t of [willy, other, admin2]) await refused(setPassword(t.id, NEW), FIXED);
}
as(admin);
await refused(setPassword(friend.id, "short"), "Bad password length");
await signIn("friend", OLD); // none of the above changed it
await setPassword(friend.id, NEW);
await assert.rejects(signIn("friend", OLD));
as(friend);
assert.equal(await api.getSession({ headers: globalThis.testHeaders }), null); // signed out everywhere
await signIn("friend", NEW);
assert.ok(!JSON.stringify(db).includes(NEW)); // stored hashed

// changing your own password (Profile): needs the current one, and other sign-ins end
const me = await join("me");
await signIn("me", OLD);
const change = (currentPassword) => api.changePassword({ body: { currentPassword, newPassword: NEW, revokeOtherSessions: true }, headers: new Headers({ cookie: me.cookie }) });
await assert.rejects(change("wrong-password"));
await signIn("me", OLD);
await change(OLD);
assert.equal(db.session.filter((s) => s.userId === me.id).length, 1);
await assert.rejects(signIn("me", OLD));
await signIn("me", NEW);

// Willy: everything, except on the ADMIN_EMAILS
as(willy);
for (const t of [willy, other]) await Promise.all([setPassword(t.id, NEW), setAdmin(t.id, false), deleteUser(t.id)].map((p) => refused(p, FIXED)));
await setPassword(admin2.id, NEW);
await signIn("admin2", NEW);
await setAdmin(friend.id, true);
assert.equal(db.user.find((u) => u.id === friend.id).admin, true);
await deleteUser(friend.id);
assert.ok(![...db.user, ...db.account, ...db.session].some((r) => r.id === friend.id || r.userId === friend.id));

console.log("users: all checks passed");
