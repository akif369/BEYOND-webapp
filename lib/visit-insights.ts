import type { Visit } from "./member-api-contract";

export const visitZone = "Asia/Kolkata";
const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: visitZone, year: "numeric", month: "2-digit", day: "2-digit" });
const dayMs = 86_400_000;
export const visitDay = (iso: string) => dateFormat.format(Date.parse(iso));
const shift = (day: string, n: number) => new Date(Date.parse(day) + n * dayMs).toISOString().slice(0, 10);
const monday = (day: string) => shift(day, -((new Date(day).getUTCDay() + 6) % 7));

export function duration(ms: number) {
  if (ms < 60_000) return ms > 0 ? "<1 min" : "0 min";
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours ? [hours + "h", minutes % 60 ? minutes % 60 + "m" : ""].join(" ").trim() : minutes + " min";
}

export function visitLength(visit: Visit, asOf: string) {
  if (!visit.checkOutAt) return null;
  const end = Date.parse(visit.checkOutAt);
  const length = end - Date.parse(visit.checkInAt);
  return length > 0 && end <= Date.parse(asOf) ? length : null;
}

// Merge overlapping check-ins so repeated scans cannot inflate gym time.
function timeAtGym(items: Visit[], asOf: string) {
  let end = 0;
  let total = 0;
  for (const item of items) {
    const length = visitLength(item, asOf);
    if (length === null) continue;
    const start = Date.parse(item.checkInAt);
    const stop = start + length;
    total += Math.max(0, stop - Math.max(start, end));
    end = Math.max(end, stop);
  }
  return total;
}

function weeklyBars(today: string, weeks: number, counts: Map<string, number>, oldestLoaded?: string) {
  return Array.from({ length: weeks }, (_, index) => {
    const date = shift(monday(today), (index + 1 - weeks) * 7);
    const end = index === weeks - 1 ? today : shift(date, 6);
    const unknown = oldestLoaded && end < oldestLoaded;
    const partial = !!oldestLoaded && date <= oldestLoaded && oldestLoaded <= end;
    return { date, end, count: unknown ? null : counts.get(date) ?? 0, partial };
  });
}

export function visitInsights(items: Visit[], asOf: string, weeks: number, hasMore: boolean) {
  const today = visitDay(asOf);
  const start = shift(monday(today), -7 * (weeks - 1));
  const sorted = [...new Map(items.map(item => [item.id, item])).values()]
    .filter(item => Date.parse(item.checkInAt) <= Date.parse(asOf))
    .sort((a, b) => Date.parse(a.checkInAt) - Date.parse(b.checkInAt));
  const groups = new Map<string, Visit[]>();
  const visits: Visit[] = [];
  for (const item of sorted) {
    const date = visitDay(item.checkInAt);
    if (date >= start) visits.push(item);
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date)!.push(item);
  }
  const days = Array.from(groups, ([date, entries]) => ({
    date, time: timeAtGym(entries, asOf), entries: entries.slice().reverse(),
  }));
  const oldestLoaded = hasMore ? days[0]?.date : undefined;
  const partial = !!oldestLoaded && oldestLoaded >= start;
  // Frequency counts each distinct attendance record, including multiple visits on one day.
  const checkInsByWeek = new Map<string, number>();
  for (const day of days) {
    const week = monday(day.date);
    checkInsByWeek.set(week, (checkInsByWeek.get(week) ?? 0) + day.entries.length);
  }
  const weeklyVisits = weeklyBars(today, 8, checkInsByWeek, oldestLoaded);
  const visitsPerWeek = weeklyVisits.some(bar => bar.partial || bar.count === null)
    ? null : weeklyVisits.reduce((total, bar) => total + (bar.count ?? 0), 0) / weeklyVisits.length;
  const range = days.filter(day => day.date >= start);
  let run = 0, best = 0;
  const counts = new Map<string, number>();
  for (const [i, day] of range.entries()) {
    run = range[i - 1]?.date === shift(day.date, -1) ? run + 1 : 1;
    best = Math.max(best, run);
    const week = monday(day.date);
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }
  const bars = weeklyBars(today, weeks, counts, oldestLoaded);
  return {
    weeklyVisits, visitsPerWeek,
    start, today, bars, partial, activeDays: range.length, activeWeeks: counts.size, best,
    checkIns: visits.length, time: timeAtGym(visits, asOf), days: days.reverse(),
  };
}
