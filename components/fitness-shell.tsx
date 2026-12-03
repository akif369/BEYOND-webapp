"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Activity, Bell, Check, ChevronDown, Dumbbell, House, LogIn, ShoppingBag, UserRound, Users, Zap } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import { AppDrawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { demoPhone, members, memberships, type Member } from "@/lib/data";
import { navigation, type FitnessPage } from "@/lib/navigation";
import { useFitness, useMemberData } from "@/lib/store";

const navIcons = { home: House, workouts: Dumbbell, activity: Activity, shop: ShoppingBag, profile: UserRound };

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="BeyondMatrix home">
      <span className="brand-mark"><Zap size={22} fill="currentColor" strokeWidth={2.4} /></span>
      <span className="brand-text">Beyond<span>Matrix</span><small>FITNESS CLUB</small></span>
    </Link>
  );
}

export function Avatar({ member, className }: { member: Member; className?: string }) {
  return <span aria-hidden="true" className={`avatar ${className ?? ""}`} style={{ background: member.color }}>{member.initials}</span>;
}

export function MemberSwitcher({ member, compact = false }: { member: Member; compact?: boolean }) {
  const switchMember = useFitness((state) => state.switchMember);
  const linked = members.filter(({ phone }) => member.phone === phone);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className={compact ? "member-trigger member-compact" : "member-trigger"} aria-label="Switch member">
          <Avatar member={member} />
          {!compact && <span><small>Viewing member</small><strong>{member.name}</strong></span>}
          <ChevronDown size={15} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel><Users size={15} /> Linked members · {linked.length}</DropdownMenuLabel>
        {linked.map((person) => (
          <DropdownMenuItem key={person.id} onSelect={() => {
            if (person.id === member.id) return;
            switchMember(person.id);
            toast.success(`Now viewing ${person.name}`);
          }}>
            <Avatar member={person} />
            <span className="menu-person"><strong>{person.name}</strong><small>{person.role}</small></span>
            {person.id === member.id && <Check className="menu-check" size={16} aria-label="Selected" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/login/"><LogIn size={16} /> Sign in with a phone</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function FitnessShell({ page, children }: { page: FitnessPage; children: (member: Member) => ReactNode }) {
  const phone = useFitness((state) => state.phone);
  const activeMember = useFitness((state) => state.activeMember);
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    Promise.resolve(useFitness.persist.rehydrate()).finally(() => setHydrated(true));
  }, []);

  const member = members.find((person) => person.phone === phone && person.id === activeMember)
    ?? members.find((person) => person.phone === phone);

  useEffect(() => {
    if (hydrated && !member) router.replace("/login/");
  }, [hydrated, member, router]);

  if (!member) return <main className="redirect-page"><Brand /><Button asChild><Link href="/login/">Sign in</Link></Button></main>;

  return (
    <MotionConfig reducedMotion="user">
      <Header page={page} member={member} />
      <main id="main-content" className="main-wrap">
        <motion.div key={`${page}-${member.id}`} initial={{ opacity: 0.82, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.23 }}>
          {children(member)}
        </motion.div>
        <footer className="app-footer"><span>BeyondMatrix Fitness Club</span><span>{phone === demoPhone ? "Demo account" : member.name}</span></footer>
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map((item) => (
          <Link key={item.id} href={item.href} aria-current={page === item.id ? "page" : undefined} className={page === item.id ? "mobile-active" : undefined}>
            <span className="mobile-icon"><img src={`/assets/nav-${item.id}.webp`} alt="" width={38} height={34} /></span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </MotionConfig>
  );
}

function Header({ page, member }: { page: FitnessPage; member: Member }) {
  const [noticesOpen, setNoticesOpen] = useState(false);
  const { noticesRead } = useMemberData();
  const readNotices = useFitness((state) => state.readNotices);
  const dueMemberships = memberships[member.id].filter(({ status }) => status === "Expiring soon");
  return (
    <header className="app-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="header-wrap">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const Icon = navIcons[item.id];
            return <Link key={item.id} href={item.href} aria-current={page === item.id ? "page" : undefined}><Icon size={17} />{item.label}</Link>;
          })}
        </nav>
        <div className="header-actions">
          <button className="icon-button notification-button" aria-label="Notifications" onClick={() => {
            setNoticesOpen(true);
            readNotices();
          }}><Bell size={19} />{!noticesRead && <i />}</button>
          <MemberSwitcher member={member} compact />
        </div>
      </div>
      <AppDrawer open={noticesOpen} onOpenChange={setNoticesOpen} title="Notifications" description={`Updates for ${member.name}`}>
        <div className="notice-list">
          {dueMemberships.map((pass) => <div className="notice-row" key={pass.id}><Bell size={19} /><div><strong>{pass.gym} expires soon</strong><p>Your membership is valid until {pass.expiry}.</p></div></div>)}
          <div className="notice-row"><Activity size={19} /><div><strong>Weekly goal</strong><p>Your activity goal is {member.goal} minutes per week.</p></div></div>
        </div>
      </AppDrawer>
    </header>
  );
}
