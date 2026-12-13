import type { Pass } from "./member-api-contract";

export const relationshipLabels = { PRIMARY: "Primary", FAMILY: "Family", FRIEND: "Friend", OTHER: "Other" };
const labels = { PENDING: "Pending", ACTIVE: "Active", FROZEN: "Frozen", EXPIRED: "Expired", CANCELLED: "Cancelled" };

export function passStatus(item: Pass, asOf?: string) {
  if (item.status !== "ACTIVE") return labels[item.status];
  const expiry = Date.parse(item.expiresAt);
  if (expiry <= Date.now()) return "Expired";
  return expiry - (asOf ? Date.parse(asOf) : Date.now()) <= 7 * 86_400_000 ? "Expiring soon" : "Active";
}
