import test from "node:test";
import assert from "node:assert/strict";
import { LABEL, timeline } from "./timeline.ts";

const at = (s: string) => new Date(`${s}T18:00Z`);

test("titles never overlap or get crossed by another blog's branch", () => {
  const dates = ["2026-12-20", "2026-12-20", "2026-12-19", "2026-12-18", "2026-12-10", "2026-12-01", "2026-11-28", "2026-08-02", "2026-08-01", "2026-08-01"].map(at);
  const { spots, width } = timeline(dates, at("2026-12-30"));
  spots.forEach((older, i) => spots.slice(0, i).forEach((newer) => {
    assert.ok(older.x < newer.x);
    if (older.up === newer.up && newer.x - older.x < LABEL) assert.ok(older.rise > newer.rise);
  }));
  assert.ok(spots.every((s) => s.x >= 0 && s.x + s.rise + LABEL <= width));
});

test("a labelled tick for every month, the year on the first and on January", () => {
  const { ticks } = timeline([at("2026-11-03")], at("2027-02-10"));
  assert.deepEqual(ticks.flatMap((t) => t.label ?? []), ["Oct 2026", "Nov", "Dec", "Jan 2027", "Feb"]);
});
