"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, Dumbbell, LogIn, LogOut, Phone, Users } from "lucide-react";
import { toast } from "sonner";
import { CheckForUpdatesButton } from "@/components/app-updates";
import { Avatar, StatusPill } from "@/components/membership-ui";
import { Button } from "@/components/ui/button";
import { members, type Member } from "@/lib/data";
import { useMemberGymContext } from "@/lib/memberships";
import { useFitness } from "@/lib/store";

export function ProfilePage({ member }: { member: Member }) {
  const { memberPasses } = useMemberGymContext(member);
  const signOut = useFitness((state) => state.signOut);
  const switchMember = useFitness((state) => state.switchMember);
  const router = useRouter();
  const linked = members.filter((person) => person.phone === member.phone);

  return (
    <>
      <div className="page-intro"><h1>Profile</h1><p>Manage the member profiles linked to your phone.</p></div>
      <div className="profile-grid">
        <section className="profile-card" aria-label="Current profile">
          <div className="profile-header"><Avatar member={member} /><div><h2>{member.name}</h2><p>{member.role}</p></div></div>
          <div className="profile-phone"><Phone size={16} /><span>+91 {member.phone.slice(0, 5)} {member.phone.slice(5)}</span></div>
          <div className="profile-actions">
            <Button variant="outline" asChild><Link href="/login/"><LogIn size={17} /> Sign in with a phone</Link></Button>
            <CheckForUpdatesButton />
            <Button variant="ghost" onClick={() => { signOut(); router.replace("/get-started/"); toast.success("Signed out"); }}><LogOut size={17} /> Sign out</Button>
          </div>
        </section>
        <section className="profile-card" aria-labelledby="linked-heading">
          <div className="profile-section-head"><h2 id="linked-heading"><Users size={20} /> Linked members</h2></div>
          <div className="linked-list">{linked.map((person) => <button type="button" onClick={() => { if (person.id !== member.id) { switchMember(person.id); toast.success(`Now viewing ${person.name}`); } }} aria-pressed={person.id === member.id} key={person.id}>
            <Avatar member={person} /><span><strong>{person.name}</strong><small>{person.role}</small></span>{person.id === member.id && <span className="viewing-label">Viewing</span>}
          </button>)}</div>
        </section>
        <section className="profile-card profile-memberships" aria-labelledby="profile-memberships-heading">
          <div className="profile-section-head"><h2 id="profile-memberships-heading"><Dumbbell size={20} aria-hidden="true" /> Gym memberships</h2><Link className="section-link" href="/memberships/">All passes <ArrowUpRight size={16} aria-hidden="true" /></Link></div>
          {memberPasses.map((pass) => <div className="profile-pass" key={pass.id}><div><strong>{pass.gym}</strong><small>{pass.plan} · {pass.expiry}</small></div><StatusPill status={pass.status} /></div>)}
        </section>
      </div>
    </>
  );
}
