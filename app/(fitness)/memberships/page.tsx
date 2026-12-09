"use client";

import { useState } from "react";
import { GymSwitcher } from "@/components/gym-switcher";
import { useCurrentMember } from "@/components/fitness-shell";
import { MembershipDetails, MembershipPass } from "@/components/membership-pass";
import { memberships, type Membership } from "@/lib/data";
import { useFitness } from "@/lib/store";

export default function MembershipsPage() {
  const member = useCurrentMember();
  const activeMembership = useFitness((state) => state.activeMembership);
  const [detail, setDetail] = useState<Membership | null>(null);
  const passes = memberships[member.id] ?? [];
  const selected = passes.find((pass) => pass.id === activeMembership);
  const orderedPasses = selected ? [selected, ...passes.filter((pass) => pass !== selected)] : passes;

  return (
    <>
      <header className="page-intro page-intro-row membership-intro">
        <div><h1>Memberships</h1><p>Gym passes for {member.name}.</p></div>
        <GymSwitcher member={member} />
      </header>
      {passes.length > 0 ? (
        <section className="membership-grid" aria-label="Gym passes">
          {orderedPasses.map((pass) => <MembershipPass key={pass.id} pass={pass} heading="h2" onView={() => setDetail(pass)} />)}
        </section>
      ) : <p className="empty-state">No gym passes are linked to this profile. Choose another member from the Gyms menu to see their passes.</p>}
      <MembershipDetails member={member} pass={detail} onClose={() => setDetail(null)} />
    </>
  );
}
