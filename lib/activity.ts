import { useSyncExternalStore } from "react";
import { week, type Member } from "@/lib/data";

type Entry = { date: string; minutes: number };
const demoTimeZone = "Asia/Kolkata";
const dayName = new Intl.DateTimeFormat("en-US", { timeZone: demoTimeZone, weekday: "short" });
const dayDate = new Intl.DateTimeFormat("en-GB", { timeZone: demoTimeZone, day: "numeric", month: "short", year: "numeric" });
const todayLabel = new Intl.DateTimeFormat("en-US", { timeZone: demoTimeZone, weekday: "long", month: "long", day: "numeric" });
const dateKey = new Intl.DateTimeFormat("en-CA", { timeZone: demoTimeZone, year: "numeric", month: "2-digit", day: "2-digit" });
const dayMs = 86_400_000;

const getClientDate = () => dateKey.format(new Date());
const getDemoDate = () => "2026-12-03";
const subscribeToDate = (onChange: () => void) => {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
};
const referenceDate = (date: string) => new Date(date + "T12:00:00Z");
export const useActivityDate = () => useSyncExternalStore(subscribeToDate, getClientDate, getDemoDate);
export const displayDay = (date: string) => dayName.format(referenceDate(date));
export const displayToday = (date: string) => todayLabel.format(referenceDate(date));
export const displayLogDate = (value: string) => dayDate.format(new Date(value));

function dateNumber(date: Date) {
  const parts = Object.fromEntries(dateKey.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

export function activitySummary(member: Member, entries: Entry[], date: string, period: "Week" | "Month" = "Week") {
  const today = referenceDate(date);
  const offset = week.indexOf(dayName.format(today));
  const startOfWeek = dateNumber(today) - offset * dayMs;
  const weights = member.visits.reduce((sum, value) => sum + value, 0);
  const baseline = member.visits.map((value) => Math.floor(value / weights * member.minutes));
  baseline[offset] += member.minutes - baseline.reduce((sum, value) => sum + value, 0);
  const isWeek = period === "Week";
  const count = isWeek ? 1 : 4;
  const start = startOfWeek - (count - 1) * 7 * dayMs;
  const logs = entries.map((entry) => ({ ...entry, dayOffset: Math.floor((dateNumber(new Date(entry.date)) - start) / dayMs) }))
    .filter(({ dayOffset }) => dayOffset >= 0 && dayOffset < count * 7);

  const bars = isWeek ? week.map((day, index) => ({ day, minutes: baseline[index] }))
    : Array.from({ length: count }, (_, index) => ({ day: `Week ${index + 1}`, minutes: [0.8, 0.93, 0.87, 1][index] * member.minutes }))
      .map((bar) => ({ ...bar, minutes: Math.round(bar.minutes) }));

  for (const { dayOffset, minutes } of logs) bars[isWeek ? dayOffset : Math.floor(dayOffset / 7)].minutes += minutes;

  return { bars, minutes: bars.reduce((sum, bar) => sum + bar.minutes, 0), goal: member.goal * count, sessions: member.series * count + logs.length };
}

