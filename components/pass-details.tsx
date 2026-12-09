"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, CreditCard, Snowflake } from "lucide-react";
import { toast } from "sonner";
import { useCurrentMember } from "@/components/fitness-shell";
import { MembershipPass } from "@/components/membership-pass";
import { AppDrawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/data";
import { useMemberGymContext } from "@/lib/memberships";
import { formatDate } from "@/lib/member-passes";
import { useFitness } from "@/lib/store";

export function PassDetailsPage({ passId }: { passId: string }) {
  const member = useCurrentMember();
  const { gyms } = useMemberGymContext(member);
  const entry = gyms.flatMap((gym) => gym.entries).find(({ pass }) => pass.id === passId);
  const [paying, setPaying] = useState(false);
  const renew = useFitness((state) => state.renewPass);
  const receipt = useFitness((state) => state.renewals[passId]);
  const back = <Link href="/memberships/" className="section-link"><ArrowLeft size={16} /> Memberships</Link>;
  if (!entry) return <div className="page-intro">{back}<h1>Pass unavailable</h1><p>This pass is outside your linked profiles.</p></div>;
  const { person, pass } = entry;
  const renewable = pass.status === "Expired" || pass.status === "Expiring soon";
  return <>
    <header className="page-intro">{back}<h1>Member pass<span>.</span></h1><p>{person.name} · {pass.gym}</p></header>
    <div className="detail-grid">
      <MembershipPass detail pass={pass} memberName={person.name} heading="h2" />
      <section className="surface-panel"><h2>Membership details</h2>
        <dl className="detail-list">
          <div><dt>Member</dt><dd>{person.name}</dd></div><div><dt>Pass number</dt><dd>{pass.id}</dd></div>
          <div><dt>Plan</dt><dd>{pass.plan}</dd></div><div><dt>Branch</dt><dd>{pass.location}</dd></div>
          <div><dt>Valid through</dt><dd>{pass.expiry}</dd></div>
        </dl>
        {renewable && <Button className="full-button" onClick={() => setPaying(true)}><CreditCard size={17} /> Renew for {money.format(pass.renewalPrice)}</Button>}
        {pass.status === "Frozen" && <p className="inline-note"><Snowflake size={18} /> This pass is paused. Contact the front desk to resume access.</p>}
        {receipt && <div className="receipt"><CheckCircle2 size={20} /><div><strong>Renewal paid · {money.format(receipt.amount)}</strong><small>Demo receipt {receipt.receipt.slice(0,8).toUpperCase()} · {formatDate(receipt.paidOn)}</small></div></div>}
      </section>
    </div>
    <AppDrawer open={paying} onOpenChange={setPaying} title="Review renewal" description={person.name + " · " + pass.gym}>
      <dl className="detail-list"><div><dt>Plan</dt><dd>{pass.plan}</dd></div><div><dt>Extension</dt><dd>30 days</dd></div><div><dt>Total</dt><dd>{money.format(pass.renewalPrice)}</dd></div></dl>
      <p className="field-note">Demo checkout. Payment is simulated on this device.</p>
      <Button className="full-button" onClick={() => {
        const paid = renew(person.id, pass.id);
        setPaying(false);
        if (paid) toast.success("Pass renewed for 30 days");
        else toast.info("This pass is already up to date");
      }}>Confirm demo payment</Button>
    </AppDrawer>
  </>;
}
