import Link from "next/link";
import { ArrowUpRight, Fingerprint, MapPin } from "lucide-react";
import { StatusPill } from "@/components/membership-ui";
import { Button } from "@/components/ui/button";
import type { Membership } from "@/lib/data";

export function MembershipPass({ pass, memberName, heading = "h3", detail = false }: { pass: Membership; memberName: string; heading?: "h2" | "h3"; detail?: boolean }) {
  const Heading = heading;
  return (
    <article className={"membership-card pass-" + pass.status.toLowerCase().replaceAll(" ", "-")}>
      <div className="membership-top">
        <span className="pass-kind"><Fingerprint size={21} aria-hidden="true" />{memberName}</span>
        <StatusPill status={pass.status} />
      </div>
      <div className="membership-content">
        <p className="pass-plan">{pass.plan}</p><Heading>{pass.gym}</Heading>
        <p className="pass-location"><MapPin size={15} aria-hidden="true" />{pass.location}</p>
      </div>
      <div className="membership-bottom">
        <div><span>{pass.status === "Expired" ? "Expired on" : "Valid until"}</span><strong>{pass.expiry}</strong></div>
        {detail ? <code className="pass-serial">{pass.id}</code> :
          <Button asChild variant="ghost" className="pass-button"><Link href={"/memberships/" + pass.id + "/"} aria-label={"View pass for " + memberName + " at " + pass.gym}>View pass <ArrowUpRight size={16} /></Link></Button>}
      </div>
    </article>
  );
}
