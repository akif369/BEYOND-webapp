"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, ViewTransition, type ReactNode } from "react";
import { Activity, Bell, ChartNoAxesColumnIncreasing, Check, ChevronDown, Dumbbell, House, LogIn, ShoppingBag, UserRound, Users, Zap } from "lucide-react";
import { useGlass } from "glassy-liquid/react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { AppDrawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { demoPhone, members, memberships, type Member } from "@/lib/data";
import { navigation, type FitnessPage } from "@/lib/navigation";
import { useFitness, useMemberData } from "@/lib/store";

const navIcons = { home: House, workouts: Dumbbell, activity: ChartNoAxesColumnIncreasing, shop: ShoppingBag, profile: UserRound };
const menuTransition = ["fitness-menu"];
const MemberContext = createContext<Member | null>(null);

export function useCurrentMember() {
  const member = useContext(MemberContext);
  if (!member) throw new Error("useCurrentMember requires FitnessShell");
  return member;
}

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

export function FitnessShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const page = navigation.find(({ href }) => href === pathname || href === `${pathname}/`)?.id;
  const transitionTypes = useReducedMotion() ? undefined : menuTransition;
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
      <Header page={page} member={member} transitionTypes={transitionTypes} />
      <main id="main-content" className="main-wrap">
        <ViewTransition default="none" update={{ default: "none", "fitness-menu": "fitness-page-transition" }}>
          <div>
            <div className="fitness-page-content" key={`${pathname}-${member.id}`}>
              <MemberContext.Provider value={member}>{children}</MemberContext.Provider>
            </div>
          </div>
        </ViewTransition>
        <footer className="app-footer"><span>BeyondMatrix Fitness Club</span><span>{phone === demoPhone ? "Demo account" : member.name}</span></footer>
      </main>
      <MobileNav page={page} transitionTypes={transitionTypes} />
    </MotionConfig>
  );
}

function MobileNav({ page, transitionTypes }: { page?: FitnessPage; transitionTypes?: string[] }) {
  const glassRef = useRef<HTMLSpanElement>(null);
  useGlass(glassRef, {
    appearance: "dark",
    material: "regular",
    radius: "capsule",
    refraction: 14,
    blur: 13,
    specular: 0.55,
    shadow: false,
  });

  return (
    <motion.nav
      className="mobile-nav"
      aria-label="Mobile navigation"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 29 }}
    >
      <span className="mobile-nav-glass" aria-hidden="true"><span ref={glassRef} /></span>
      {navigation.map((item) => {
        const Icon = navIcons[item.id];
        const active = page === item.id;
        return (
          <Link key={item.id} href={item.href} transitionTypes={transitionTypes} aria-current={active ? "page" : undefined}>
            <motion.span className="mobile-icon" whileTap={{ scale: .92 }} aria-hidden="true">
              {active && <motion.span className="mobile-active-glow" layoutId="mobile-active-glow" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <Icon size={20} strokeWidth={active ? 2.25 : 1.8} />
            </motion.span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </motion.nav>
  );
}

function Header({ page, member, transitionTypes }: { page?: FitnessPage; member: Member; transitionTypes?: string[] }) {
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
            return <Link key={item.id} href={item.href} transitionTypes={transitionTypes} aria-current={page === item.id ? "page" : undefined}><Icon size={17} />{item.label}</Link>;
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
