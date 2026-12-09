import type { Member, Membership } from "@/lib/data";

export function Avatar({ member }: { member: Member }) {
  return <span aria-hidden="true" className="avatar" style={{ background: member.color }}>{member.initials}</span>;
}

export function StatusPill({ status }: { status: Membership["status"] }) {
  return <span className={`status-pill status-${status.toLowerCase().replaceAll(" ", "-")}`}><i />{status}</span>;
}
