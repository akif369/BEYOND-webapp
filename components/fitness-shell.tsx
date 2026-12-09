"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Activity, Bell, ChartNoAxesColumnIncreasing, Dumbbell, House, Ticket, UserRound } from "lucide-react";
import { MotionConfig } from "motion/react";
import { Brand } from "@/components/brand";
import { GymSwitcher } from "@/components/gym-switcher";
import { AppDrawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { demoPhone, members, memberships, type Member } from "@/lib/data";
import { navigation, primaryNavigation, type FitnessPage } from "@/lib/navigation";
import { useFitness, useMemberData } from "@/lib/store";

const navIcons = { home: House, memberships: Ticket, workouts: Dumbbell, activity: ChartNoAxesColumnIncreasing, profile: UserRound };
const MemberContext = createContext<Member | null>(null);

export function useCurrentMember() {
  const member = useContext(MemberContext);
  if (!member) throw new Error("useCurrentMember requires FitnessShell");
  return member;
}

export function FitnessShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const pageIndex = navigation.findIndex(({ href }) => href === pathname || href === `${pathname}/`);
  const page = navigation[pageIndex]?.id;
  const previousPageIndex = useRef(pageIndex);
  const routeContent = useRef<HTMLDivElement>(null);
  const phone = useFitness((state) => state.phone);
  const activeMember = useFitness((state) => state.activeMember);
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);

  useLayoutEffect(() => {
    const fromIndex = previousPageIndex.current;
    previousPageIndex.current = pageIndex;
    const content = routeContent.current;
    if (!content || fromIndex < 0 || pageIndex < 0 || fromIndex === pageIndex) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    content.dataset.routeDirection = pageIndex > fromIndex ? "forward" : "backward";
    return () => { delete content.dataset.routeDirection; };
  }, [pageIndex]);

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
      <PrimaryNav page={page} placement="mobile" />
      <main id="main-content" className="main-wrap" tabIndex={-1}>
        <div ref={routeContent} key={pageIndex} className="fitness-page-content" onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && event.animationName === "fitness-route-enter") {
            delete event.currentTarget.dataset.routeDirection;
          }
        }}>
          <MemberContext.Provider key={member.id} value={member}>{children}</MemberContext.Provider>
        </div>
        <footer className="app-footer"><span>BeyondMatrix Fitness Club</span><span>{phone === demoPhone ? "Demo account" : member.name}</span></footer>
      </main>
    </MotionConfig>
  );
}

function PrimaryNav({ page, placement }: {
  page?: FitnessPage;
  placement: "desktop" | "mobile";
}) {
  return (
    <nav className={`primary-nav ${placement}-nav`} aria-label="Main navigation">
      {primaryNavigation.map((item) => {
        const Icon = navIcons[item.id];
        const active = page === item.id;
        return (
          <Link key={item.id} href={item.href} aria-current={active ? "page" : undefined}>
            <Icon className="nav-icon" size={20} strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Header({ page, member }: { page?: FitnessPage; member: Member }) {
  const [noticesOpen, setNoticesOpen] = useState(false);
  const { noticesRead } = useMemberData();
  const readNotices = useFitness((state) => state.readNotices);
  const dueMemberships = memberships[member.id].filter(({ status }) => status === "Expiring soon");
  return (
    <header className="app-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="header-wrap">
        <Brand />
        <PrimaryNav page={page} placement="desktop" />
        <div className="header-actions">
          <button className="icon-button notification-button" aria-label={noticesRead ? "Notifications" : "Notifications, unread updates"} onClick={() => {
            setNoticesOpen(true);
            readNotices();
          }}><Bell size={19} aria-hidden="true" />{!noticesRead && <i aria-hidden="true" />}</button>
          <GymSwitcher member={member} compact />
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
