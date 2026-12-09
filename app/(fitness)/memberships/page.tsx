"use client";

import { GymSwitcher } from "@/components/gym-switcher";
import { useCurrentMember } from "@/components/fitness-shell";
import { MembershipPass } from "@/components/membership-pass";
import { useMemberGymContext } from "@/lib/memberships";

export default function MembershipsPage() {
  const member = useCurrentMember();
  const { memberPasses, currentPass } = useMemberGymContext(member);
  const passes = currentPass ? [currentPass, ...memberPasses.filter((p) => p.id !== currentPass.id)] : memberPasses;
  return <>
    <header className="page-intro page-intro-row membership-intro">
      <div><h1>Memberships<span>.</span></h1><p>Passes and renewals for {member.name}.</p></div>
      <GymSwitcher member={member} />
    </header>
    {passes.length ? <section className="membership-grid" aria-label="Gym passes">{passes.map((pass) =>
      <MembershipPass key={pass.id} memberName={member.name} pass={pass} heading="h2" />)}</section> :
      <p className="empty-state">No passes are linked to this profile.</p>}
  </>;
}
