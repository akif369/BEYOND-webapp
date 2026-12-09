"use client";

import { ArrowUpRight, Building2, MapPin } from "lucide-react";
import { Avatar, StatusPill } from "@/components/membership-ui";
import { Button } from "@/components/ui/button";
import { AppDrawer } from "@/components/ui/drawer";
import type { Member, Membership } from "@/lib/data";

export function MembershipPass({ pass, onView, heading = "h3", memberName }: { pass: Membership; onView: () => void; heading?: "h2" | "h3"; memberName?: string }) {
  const Heading = heading;
  return (
    <article className={`membership-card pass-${pass.theme}`}>
      <div className="membership-top">
        <span className="pass-kind"><Building2 size={17} aria-hidden="true" /> {memberName ?? "Member pass"}</span>
        <StatusPill status={pass.status} />
      </div>
      <div className="membership-content">
        <p className="pass-plan">{pass.plan}</p>
        <Heading>{pass.gym}</Heading>
        <p className="pass-location"><MapPin size={15} aria-hidden="true" />{pass.location}</p>
      </div>
      <div className="membership-bottom">
        <div><span>{pass.status === "Expired" ? "Expired on" : "Valid until"}</span><strong>{pass.expiry}</strong></div>
        <Button type="button" variant="ghost" className="pass-button" onClick={onView} aria-label={memberName ? `View pass for ${memberName} at ${pass.gym}` : `View pass for ${pass.gym}`}>View pass <ArrowUpRight size={16} aria-hidden="true" /></Button>
      </div>
    </article>
  );
}

export function MembershipDetails({ member, pass, onClose }: { member: Member; pass: Membership | null; onClose: () => void }) {
  return (
    <AppDrawer open={!!pass} onOpenChange={(open) => { if (!open) onClose(); }} title={pass?.gym ?? "Membership"} description={pass?.plan ?? ""}>
      {pass && <>
        <div className="detail-member"><Avatar member={member} /><strong>{member.name}</strong><StatusPill status={pass.status} /></div>
        <dl className="detail-list">
          <div><dt>Membership ID</dt><dd>{pass.id}</dd></div>
          <div><dt>Gym location</dt><dd>{pass.location}</dd></div>
          <div><dt>{pass.status === "Expired" ? "Expired on" : "Valid until"}</dt><dd>{pass.expiry}</dd></div>
        </dl>
        <Button type="button" className="full-button" onClick={onClose}>Done</Button>
      </>}
    </AppDrawer>
  );
}
