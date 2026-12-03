"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { Dumbbell, LogIn, LogOut, Phone, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { Avatar, MemberSwitcher } from "@/components/fitness-shell";
import { StatusPill } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { members, memberships, type Member } from "@/lib/data";
import { useFitness } from "@/lib/store";

export function ProfilePage({ member }: { member: Member }) {
  const signOut = useFitness((state) => state.signOut);
  const switchMember = useFitness((state) => state.switchMember);
  const router = useRouter();
  const linked = members.filter((person) => person.phone === member.phone);

  return (
    <>
      <div className="page-intro"><div className="section-kicker"><UserRound size={15} /> ACCOUNT</div><h1>Profile<span>.</span></h1><p>Manage the member profiles linked to your phone.</p></div>
      <div className="profile-grid">
        <section className="profile-card" aria-label="Current profile">
          <div className="profile-header"><Avatar member={member} /><div><h2>{member.name}</h2><p>{member.role}</p></div></div>
          <div className="profile-phone"><Phone size={16} /><span>+91 {member.phone.slice(0, 5)} {member.phone.slice(5)}</span></div>
          <div className="profile-actions">
            <Button variant="outline" asChild><Link href="/login/"><LogIn size={17} /> Sign in with a phone</Link></Button>
            <Button variant="ghost" onClick={() => { signOut(); router.replace("/login/"); toast.success("Signed out"); }}><LogOut size={17} /> Sign out</Button>
          </div>
        </section>
        <section className="profile-card" aria-labelledby="linked-heading">
          <div className="profile-section-head"><h2 id="linked-heading"><Users size={20} /> Linked members</h2><MemberSwitcher member={member} compact /></div>
          <div className="linked-list">{linked.map((person) => <button type="button" onClick={() => { if (person.id !== member.id) { switchMember(person.id); toast.success(`Now viewing ${person.name}`); } }} aria-pressed={person.id === member.id} key={person.id}>
            <Avatar member={person} /><span><strong>{person.name}</strong><small>{person.role}</small></span>{person.id === member.id && <span className="viewing-label">Viewing</span>}
          </button>)}</div>
        </section>
        <section className="profile-card profile-memberships" aria-labelledby="profile-memberships-heading">
          <h2 id="profile-memberships-heading"><Dumbbell size={20} /> Gym memberships</h2>
          {memberships[member.id].map((pass) => <div className="profile-pass" key={pass.id}><div><strong>{pass.gym}</strong><small>{pass.plan} · {pass.expiry}</small></div><StatusPill status={pass.status} /></div>)}
        </section>
      </div>
    </>
  );
}
