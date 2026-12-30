// Where everything goes on the profile's blog timeline (components/BlogTimeline.tsx), in px. Dates are read as UTC, like
// the ones on the blogs themselves.

const PER_DAY = 8;
const MIN_MONTHS = 5; // so the line fills a wide screen
export const LABEL = 150; // how wide a title can be
const RISE = 60, LANE = 64; // how far the nearest titles sit from the line, and each row beyond
const APART = 14; // blogs from the same day still get a dot each

const x = (from: number, t: number) => ((t - from) / 86_400_000) * PER_DAY;

export type Spot = { x: number; rise: number; up: boolean };

// dates: newest first
export function timeline(dates: Date[], now = new Date()) {
  const last = new Date(Math.max(+now, ...dates.map(Number)));
  const first = new Date(Math.min(+last, ...dates.map(Number)));
  const y = last.getUTCFullYear(), m = last.getUTCMonth();
  const start = Math.min(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1), Date.UTC(y, m - MIN_MONTHS + 1, 1));
  const end = Date.UTC(y, m + 1, 1);

  const ticks: { x: number; label?: string }[] = [];
  for (let d = new Date(start); +d < end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const label = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
    ticks.push({ x: x(start, +d), label: ticks.length === 0 || d.getUTCMonth() === 0 ? `${label} ${d.getUTCFullYear()}` : label });
    for (const day of [8, 15, 22]) ticks.push({ x: x(start, +d) + (day - 1) * PER_DAY });
  }

  // Branches lean right. Going from the newest back, a blog whose title would run into a newer one's goes a row further
  // out than it, on whichever side of the line that's closer: that way no branch crosses a title either.
  const spots: (Spot & { lane: number })[] = [];
  for (const date of dates) {
    const at = Math.min(x(start, +date), (spots.at(-1)?.x ?? Infinity) - APART);
    const lane = (up: boolean) => 1 + Math.max(-1, ...spots.filter((s) => s.up === up && s.x < at + LABEL + 10).map((s) => s.lane));
    const a = lane(true), b = lane(false), before = spots.at(-1);
    const up = a === b ? !before?.up : a < b;
    const row = Math.min(a, b);
    spots.push({ x: at, up, lane: row, rise: RISE + row * LANE });
  }
  // a burst of blogs at the very start can get nudged off the left end
  const shift = Math.max(0, 12 - Math.min(12, ...spots.map((s) => s.x)));
  for (const s of [...spots, ...ticks]) s.x += shift;

  const reach = (up: boolean) => Math.max(RISE, ...spots.filter((s) => s.up === up).map((s) => s.rise)) + LANE / 2;
  return { ticks, spots, above: reach(true), below: reach(false), width: Math.max(shift + x(start, end), ...spots.map((s) => s.x + s.rise + LABEL + 16)) };
}
