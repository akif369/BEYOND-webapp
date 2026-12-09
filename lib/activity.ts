"use client";

import { useMemo, useSyncExternalStore } from "react";
import { week, workouts, type Member } from "@/lib/data";
import { addDays, daysBetween, gymDate, seedReference } from "@/lib/member-passes";
import { useFitness, useMemberData, type ActivityEntry } from "@/lib/store";

const gymZone = "Asia/Kolkata";
const dayName = new Intl.DateTimeFormat("en-US", { timeZone: gymZone, weekday: "short" });
const dayDate = new Intl.DateTimeFormat("en-GB", { timeZone: gymZone, day: "numeric", month: "short", year: "numeric" });
const todayLabel = new Intl.DateTimeFormat("en-US", { timeZone: gymZone, weekday: "long", month: "long", day: "numeric" });
const subscribeToDate = (onChange: () => void) => {
  const timer = window.setInterval(onChange, 60000);
  document.addEventListener("visibilitychange", onChange);
  return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onChange); };
};
export const useActivityDate = () => useSyncExternalStore(subscribeToDate, gymDate, () => seedReference);
const referenceDate = (date: string) => new Date(date + "T12:00:00Z");
export const displayDay = (date: string) => dayName.format(referenceDate(date));
export const displayToday = (date: string) => todayLabel.format(referenceDate(date));
export const displayLogDate = (value: string) => dayDate.format(new Date(value));

export function useWorkoutHistory(member: Member) {
  const { activity } = useMemberData();
  const anchor = useFitness((s) => s.seedDate);
  return useMemo(() => {
    const samples = [1, 3, 5, 8, 10, 14].slice(0, member.series + 1).map((days, index) => {
      const workout = workouts[(index + member.series) % workouts.length];
      return { id: member.id + "-demo-" + index, title: workout.title, minutes: workout.duration, date: addDays(anchor, -days) + "T09:00:00+05:30" };
    });
    return [...activity, ...samples].sort((a,b) => Date.parse(b.date) - Date.parse(a.date));
  }, [activity, anchor, member.id, member.series]);
}

export function activitySummary(member: Member, entries: ActivityEntry[], date: string, period: "Week" | "Month" = "Week") {
  const isWeek = period === "Week";
  const start = isWeek ? addDays(date, -week.indexOf(displayDay(date))) : date.slice(0,7) + "-01";
  const daysInMonth = new Date(Date.UTC(Number(date.slice(0,4)), Number(date.slice(5,7)), 0)).getUTCDate();
  const bars = (isWeek ? week : Array.from({ length: Math.ceil(daysInMonth/7) }, (_,i) => String(i*7+1) + "–" + Math.min(daysInMonth, (i+1)*7))).map((day) => ({ day, minutes: 0 }));
  let sessions = 0;
  for (const entry of entries) {
    const day = gymDate(new Date(entry.date));
    if (day < start || day > date) continue;
    const offset = daysBetween(start, day);
    bars[isWeek ? offset : Math.floor(offset/7)].minutes += entry.minutes;
    sessions++;
  }
  return { bars, minutes: bars.reduce((sum,b) => sum+b.minutes,0), sessions, goal: isWeek ? member.goal : Math.round(member.goal*daysInMonth/7) };
}
