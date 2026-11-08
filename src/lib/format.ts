// Date helpers. Every calendar date in OurYearbook is a UTC `yyyy-mm-dd`
// string — never a local Date and never a timestamp. Keep all arithmetic in
// UTC so a reader in UTC+8 and a reader in UTC-8 agree on the same opening day.

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const parse = (iso: string) => {
  const parts = iso.slice(0, 10).split("-").map(Number);
  return { y: parts[0] ?? 0, m: parts[1] ?? 1, d: parts[2] ?? 1 };
};

/** "Aug 10–15, 2022" · "Jun 9, 2023" · "Aug 10, 2022 – Aug 15, 2022" across months */
export function formatEventRange(start: string, end?: string) {
  const s = parse(start);
  if (!end || end === start) return `${MONTHS[s.m - 1]} ${s.d}, ${s.y}`;
  const e = parse(end);
  if (s.y === e.y && s.m === e.m) return `${MONTHS[s.m - 1]} ${s.d}–${e.d}, ${s.y}`;
  if (s.y === e.y) return `${MONTHS[s.m - 1]} ${s.d} – ${MONTHS[e.m - 1]} ${e.d}, ${s.y}`;
  return `${MONTHS[s.m - 1]} ${s.d}, ${s.y} – ${MONTHS[e.m - 1]} ${e.d}, ${e.y}`;
}

/** "May 20, 2026" */
export function formatDate(iso: string) {
  if (!iso) return "";
  const { y, m, d } = parse(iso.slice(0, 10));
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "May 2026" */
export function formatMonthYear(iso: string) {
  const { y, m } = parse(iso.slice(0, 10));
  return `${MONTHS[m - 1]} ${y}`;
}

export function monthLong(iso: string) {
  const { m } = parse(iso.slice(0, 10));
  return MONTHS_LONG[m - 1];
}

export function yearOf(iso: string) {
  return parse(iso.slice(0, 10)).y;
}

export function monthOf(iso: string) {
  return parse(iso.slice(0, 10)).m;
}

/** Whole days from `now` until `target`. Negative when the date already passed. */
export function daysUntil(target: string, now: string) {
  const t = new Date(`${target.slice(0, 10)}T00:00:00Z`).getTime();
  const n = new Date(`${now.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((t - n) / 86_400_000);
}

export function humanCountdown(target: string, now: string) {
  const days = daysUntil(target, now);
  if (days <= 0) return "Unlocked";
  if (days === 1) return "Opens tomorrow";
  if (days < 60) return `Opens in ${days} days`;
  const months = Math.round(days / 30);
  if (months < 24) return `Opens in ${months} months`;
  return `Opens in ${Math.round(days / 365)} years`;
}

/** Today's UTC calendar day. Single source shared by the client and server. */
export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Adds calendar years to a UTC date using UTC arithmetic. The old
 * `getFullYear()`/`setFullYear()` version mixed local time with
 * `toISOString()` and shifted the result by a day for anyone east/west of UTC.
 * Feb 29 clamps to Feb 28 when the target year is not a leap year.
 */
export function addYearsUtc(iso: string, years: number) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const month = (m ?? 1) - 1;
  const target = new Date(Date.UTC((y ?? 0) + years, month, d ?? 1));
  if (target.getUTCMonth() !== month) target.setUTCDate(0);
  return target.toISOString().slice(0, 10);
}

/** Adds whole UTC calendar days to a `yyyy-mm-dd` date. `days` may be negative. */
export function addDaysUtc(iso: string, days: number) {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
