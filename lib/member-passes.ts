import { memberships, type Membership } from "@/lib/data";

export type Renewal = { passId: string; paidOn: string; validUntil: string; amount: number; receipt: string };
export type Renewals = Record<string, Renewal>;
export const seedReference = "2026-12-09";
const dayMs = 86400000;
export const gymDate = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / dayMs);
export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);
export const formatDate = (date: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date));

export function resolvePass(base: Membership, renewals: Renewals, anchor: string, today: string) {
  const expiresOn = renewals[base.id]?.validUntil ?? addDays(anchor, daysBetween(seedReference, base.expiry));
  const daysLeft = daysBetween(today, expiresOn);
  const status: Membership["status"] = base.status === "Frozen" ? "Frozen" : daysLeft < 0 ? "Expired" : daysLeft <= 7 ? "Expiring soon" : "Active";
  return { ...base, status, expiresOn, expiry: formatDate(expiresOn) };
}

export function passesForMember(id: string, renewals: Renewals, anchor: string, today: string) {
  return (memberships[id] ?? []).map((pass) => resolvePass(pass, renewals, anchor, today));
}
