// Self-check for who may do what in the backend's Users panel (app/profile/actions.ts), and that friends only reach their
// own data in the apps they share with admins (lib/admin.ts), with the real auth setup on an
// in-memory database: it never connects to MongoDB. Run: node scripts/users-check.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";

process.env.BETTER_AUTH_SECRET = "only-for-this-check-0123456789abcdef";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
const db = globalThis.testDb = { user: [], session: [], account: [], verification: [] };
globalThis.testHeaders = new Headers();
const calls = globalThis.calls = [];

// stand-ins for Next and the database; everything else is the site's own code
const fake = {
  "next/headers": "export const headers = async () => globalThis.testHeaders;",
  "next/cache": "export const revalidatePath = () => {};",
  "better-auth/adapters/mongodb": 'import { memoryAdapter } from "better-auth/adapters/memory"; export const mongodbAdapter = () => memoryAdapter(globalThis.testDb);',
  mongoose: "export default async () => ({ connection: { getClient: () => ({ db() {} }), db: { collection: () => ({ deleteOne: async (f) => { globalThis.calls.push(['deleteOne', f]); } }) } } });",
  // every model: notes each call and hands back something harmless
  model: `
    const row = { updatedAt: 0, seq: 1, image: "front", back: "back", toObject: () => row };
    const query = (v) => ({ ...row, sort: () => query(v), select: () => query(v), limit: () => query(v), lean: async () => v });
    export default new Proxy({}, { get: (_, method) => (...args) => { globalThis.calls.push([method, ...args]); return query(method === "find" ? [] : row); } });
    export const CATEGORIES = ["TOP"], isImageId = () => true, supplementDay = (owner, day) => day;
    export const deleteUnusedImage = async (_id, owner) => { globalThis.calls.push(["deleteUnusedImage", { _id, owner }]); };`,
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
const { setRole, setPassword, deleteUser, reviewBlog } = await import("../app/profile/actions.ts");
const wardrobe = await import("../app/wardrobe/actions.ts"), shopping = await import("../app/profile/shopping-actions.ts");
const calories = await import("../app/calories/actions.ts"), instagram = await import("../app/followback/actions.ts"), images = await import("../app/images/actions.ts");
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
  await refused(setRole(friend.id, "admin"), NO);
  await refused(deleteUser(friend.id), NO);
}

// admins: passwords of plain accounts only
for (const who of [admin, other]) {
  as(who);
  await refused(setRole(friend.id, "admin"), NO);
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
for (const t of [willy, other]) await Promise.all([setPassword(t.id, NEW), setRole(t.id, "user"), deleteUser(t.id)].map((p) => refused(p, FIXED)));
await setPassword(admin2.id, NEW);
await signIn("admin2", NEW);
await setRole(friend.id, "admin");
assert.equal(db.user.find((u) => u.id === friend.id).admin, true);
await refused(setRole(friend.id, "owner"), "Unknown role");

// The apps friends share with admins: everything a friend does is limited to their own data, and plain accounts get nothing
const photo = new FormData();
photo.set("image", new File(["x"], "x.png", { type: "image/png" }));
const everything = [
  () => wardrobe.loadWardrobe(), () => wardrobe.saveItem({ name: "x" }), () => wardrobe.saveItem({ id: "x", name: "x" }), () => wardrobe.deleteItem("x"),
  () => shopping.addShoppingItem({ text: "x" }), () => shopping.setShoppingItemDone("x", true), () => shopping.deleteShoppingItem("x"), () => shopping.clearCheckedShoppingItems(),
  () => calories.addFoodEntry("2026-01-01", "x", 1), () => calories.deleteFoodEntry("x"), () => calories.setSupplementTaken("2026-01-01", "d3", true),
  () => instagram.loadSnapshot(), () => instagram.saveSnapshot(["x"]), () => images.uploadImage(photo), () => images.discardImage("x"),
];
const pal = await join("pal"), stranger = await join("stranger");
const signUp = api.signUpEmail({ body: { name: "sly", email: "sly@example.com", password: OLD, friend: true } });
await signUp.catch(() => {});
assert.ok(!db.user.some((u) => u.email === "sly@example.com" && u.friend)); // nobody makes themselves a friend
as(willy);
await setRole(pal.id, "friend");
for (const [who, owner] of [[pal, pal.id], [willy, null]]) {
  as(who);
  for (const act of everything) {
    calls.length = 0;
    await act();
    const reached = calls.filter(([method, filter]) => !(method === "findOne" && !filter)); // the next item number looks at everyone's
    assert.ok(reached.length, String(act));
    for (const [method, filter] of reached) assert.equal(filter.owner ?? null, owner, `${act} ${method}`);
    if (owner) for (const [method, filter] of reached) if (method === "create" && filter.type) assert.equal(filter.private, true);
  }
}
for (const who of [null, stranger]) {
  as(who);
  for (const act of everything) {
    calls.length = 0;
    assert.equal(await act().catch(() => null), null, String(act));
    assert.equal(calls.length, 0, String(act));
  }
}
as(pal); // a friend is a plain account everywhere else
await refused(setRole(pal.id, "admin"), NO);
await refused(setPassword(stranger.id, NEW), NO);
await refused(reviewBlog("x", true), NO);
as(willy);
await setRole(pal.id, "user"); // takes effect on the sign-in they already have
as(pal);
assert.equal(await wardrobe.loadWardrobe(), null);

as(willy);
calls.length = 0;
await deleteUser(friend.id);
assert.equal(calls.length, 7); // six models and SAT progress
for (const [, filter] of calls) assert.equal(filter.owner ?? filter._id, friend.id);
assert.ok(![...db.user, ...db.account, ...db.session].some((r) => r.id === friend.id || r.userId === friend.id));

console.log("users: all checks passed");
