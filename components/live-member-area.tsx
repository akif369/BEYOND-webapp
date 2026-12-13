"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, CloudOff, Dumbbell, Fingerprint, Footprints, House, MapPin, ShoppingBag, Ticket, UserRound, UsersRound } from "lucide-react";
import { CustomerShop, PersonalTraining } from "@/components/customer-workspace";
import { Brand } from "@/components/brand";
import { MemberGymSwitcher, usePreferredGym } from "@/components/member-gym-switcher";
import { ProfileDirectory } from "@/components/profile-directory";
import { passStatus, relationshipLabels } from "@/lib/profile-display";
import { Button } from "@/components/ui/button";
import { jsonPost, MemberApiError, memberRequest } from "@/lib/live-member-api";
import { attendancePage, memberData, pass, passHistory, sessionData, trainingData, workout, type Connection, type Pass, type Visit } from "@/lib/member-api-contract";

const sections = [
  { href: "/", label: "Home", icon: House },
  { href: "/memberships/", label: "Passes", icon: Ticket },
  { href: "/activity/", label: "Visits", icon: Footprints },
  { href: "/workouts/", label: "Workouts", icon: Dumbbell },
  { href: "/shop/", label: "Shop", icon: ShoppingBag },
  { href: "/profile/", label: "Profile", icon: UserRound },
];
const relationshipOrder = { PRIMARY: 0, FAMILY: 1, FRIEND: 2, OTHER: 3 };

function groupByGym(connections: Connection[]) {
  const gyms = new Map<string, Connection[]>();
  for (const connection of connections) {
    const profiles = gyms.get(connection.gymId);
    if (profiles) profiles.push(connection);
    else gyms.set(connection.gymId, [connection]);
  }
  for (const profiles of gyms.values()) {
    profiles.sort((left, right) => {
      const leftOrder = left.relationship ? relationshipOrder[left.relationship] : 4;
      const rightOrder = right.relationship ? relationshipOrder[right.relationship] : 4;
      return leftOrder - rightOrder || left.displayName.localeCompare(right.displayName) || left.id.localeCompare(right.id);
    });
  }
  return gyms;
}

function memberOption(profile: Connection, profiles: Connection[]) {
  const relationship = profile.relationship && relationshipLabels[profile.relationship];
  const duplicate = profiles.some(other => other.id !== profile.id
    && other.displayName === profile.displayName && other.relationship === profile.relationship);
  return [profile.displayName, relationship, duplicate && profile.memberNumber].filter(Boolean).join(" · ");
}

function useMemberRead<T>(path: string, schema: z.ZodType<T>) {
  const [result, setResult] = useState<{ path: string; value: T; version: number } | null>(null);
  const [error, setError] = useState<{ path: string; status: number } | null>(null);
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => {
    setError(null);
    setVersion(value => value + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    memberRequest(path, schema, { signal: controller.signal }).then(
      value => { if (!controller.signal.aborted) setResult({ path, value, version }); },
      reason => {
        if (controller.signal.aborted) return;
        setResult(null);
        setError({ path, status: reason instanceof MemberApiError ? reason.status : 503 });
      },
    );
    return () => controller.abort();
  }, [path, schema, version]);
  return { value: result?.path === path ? result.value : undefined, status: error?.path === path ? error.status : null,
    refreshing: result?.path === path && result.version !== version, retry };
}

function ReadState({ status, retry }: { status: number | null; retry: () => void }) {
  if (status === 401) return <p className="empty-state"><Link href="/login/">Sign in again</Link> to continue.</p>;
  if (status === 404) return <p className="empty-state" role="status">This gym record is no longer available.</p>;
  return status ? <div className="empty-state">
    <p role="alert">Your gym information is temporarily unavailable.</p><Button type="button" onClick={retry}>Try again</Button>
  </div> : <p className="empty-state" role="status">Loading your gym information…</p>;
}

export function LiveMemberArea() {
  const pathname = usePathname();
  const query = useSearchParams();
  const router = useRouter();
  const shopping = pathname.startsWith("/shop");
  const { value, status, retry, refreshing } = useMemberRead(shopping ? "/account" : "/me?include=passes", sessionData);
  const preference = usePreferredGym(value?.preferenceKey);
  const gyms = groupByGym(value?.connections ?? []);
  const gymOptions = shopping ? value?.gymChoices ?? [] : Array.from(gyms.values(), profiles => profiles[0]);
  const multiGym = gymOptions.length > 1;
  const requested = query.get("connection");
  const profile = pathname.startsWith("/profile");
  // Explicit pass and member links take precedence. A saved gym is only a hint.
  const preferred = gymOptions.find(gym => gym.gymId === preference.gymId) ?? gymOptions[0];
  const requestedMember = requested ? value?.connections.find(item => item.id === requested) : undefined;
  const isHome = pathname === "/";
  const membershipPage = pathname.startsWith("/memberships");
  const detailId = membershipPage ? query.get("id") : null;
  const history = membershipPage && query.get("view") === "history";
  const overview = membershipPage && !history && !detailId;
  // A removed connection must not hide the directory. Never substitute another
  // member on a personal detail, history, visit or workout deep link.
  const canDefault = !requested || profile || isHome || overview;
  const selected = requestedMember ?? (canDefault && preferred ? gyms.get(preferred.gymId)?.[0] : undefined);
  const currentGym = shopping ? gymOptions.find(gym => gym.id === requested) ?? preferred : selected;
  const gymProfiles = selected ? gyms.get(selected.gymId) ?? [] : [];
  const orderedGyms = Array.from(gyms.values()).sort((a, b) =>
    Number(b === gymProfiles) - Number(a === gymProfiles));
  const visits = pathname.startsWith("/activity");
  const workouts = pathname.startsWith("/workouts");
  const memberOptions = visits || workouts ? gymProfiles.filter(item => !item.passOnly) : gymProfiles;
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden && !shopping) retry(); }, 300000);
    function onVisible() { if (document.visibilityState === "visible") retry(); }
    function onPageShow(event: PageTransitionEvent) { if (event.persisted) retry(); }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", retry);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", retry);
    };
  }, [retry, shopping]);
  useEffect(() => {
    if (status === 401) router.replace(`/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [router, status]);

  function href(base: string, connectionId?: string) {
    return connectionId ? `${base}?connection=${connectionId}` : base;
  }
  function navHref(base: string) {
    if (base === "/profile/" && (isHome || overview || shopping)) return base;
    if (shopping) return href(base, currentGym?.id ?? requested ?? undefined);
    if (base === "/shop/") return href(base, gymProfiles[0]?.id);
    const activity = base === "/activity/" || base === "/workouts/";
    return href(base, activity && selected?.passOnly ? gymProfiles[0]?.id : selected?.id ?? requested ?? undefined);
  }

  async function logout() {
    setSigningOut(true);
    setLogoutError(false);
    try {
      await memberRequest("/auth/logout", z.undefined(), jsonPost());
      window.location.replace("/login/");
    } catch {
      setSigningOut(false);
      setLogoutError(true);
    }
  }

  return <>
    <header className={multiGym ? "app-header member-header has-gym-switch" : "app-header member-header"}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="header-wrap"><Brand />
        {value && <nav className="primary-nav desktop-nav" aria-label="Main navigation">
          {sections.filter(tab => !multiGym || tab.href !== "/profile/").map(tab => <Link key={tab.href} href={navHref(tab.href)}
            aria-current={pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href)) ? "page" : undefined}>{tab.label}</Link>)}
        </nav>}
        {value && <div className="header-actions">
          {multiGym && <MemberGymSwitcher gyms={gymOptions} current={currentGym} onSwitch={gym => {
            preference.save(gym.gymId);
            if (gym.gymId !== currentGym?.gymId) router.push(href(membershipPage ? "/memberships/" : pathname, gym.id));
          }} />}
          <Link href={navHref("/profile/")} className="member-profile-shortcut" aria-label="Profile" aria-current={profile ? "page" : undefined}><UserRound size={21} aria-hidden="true" /></Link>
          <Button className="member-header-logout" variant="outline" disabled={signingOut} onClick={() => void logout()}>{signingOut ? "Signing out…" : "Sign out"}</Button>
        </div>}
      </div>
    </header>
    {value && <nav className="primary-nav mobile-nav member-mobile-nav" aria-label="Main navigation">
      {sections.filter(tab => tab.href !== "/profile/").map(tab => <Link key={tab.href} href={navHref(tab.href)}
        aria-current={pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href)) ? "page" : undefined}><tab.icon className="nav-icon" size={20} aria-hidden="true" /><span>{tab.label}</span></Link>)}
    </nav>}
    <main className="main-wrap member-main" id="main-content" tabIndex={-1}>
      {logoutError && <p className="form-error" role="alert">Sign-out failed. Try again.</p>}
      {!value ? <ReadState status={status} retry={retry} /> : <>
        <header className="page-intro page-intro-row membership-intro member-intro">
          <div>
            <h1>{shopping ? "Shop" : detailId ? "Member pass" : history ? "Pass history" : profile ? "Your profiles" : visits ? "Gym visits" : workouts ? "Workouts" : membershipPage ? "Memberships" : selected ? `Hi, ${gymProfiles[0]?.displayName ?? selected.displayName}` : "Your member space"}<span>.</span></h1>
            {shopping ? <p>Browse gym essentials and request items.</p> : profile ?
              <p>{value.connections.length} {value.connections.length === 1 ? "profile" : "profiles"} across {gyms.size} {gyms.size === 1 ? "gym" : "gyms"}</p> : selected &&
              <p className="member-context"><MapPin size={16} aria-hidden="true" />{selected.gym}{selected.branch ? ` · ${selected.branch}` : ""}</p>}
          </div>
          <div className="live-selectors">
            {profile && !value.offline && <button type="button" className="all-profiles-link" disabled={refreshing} onClick={retry}>
              {refreshing ? "Refreshing…" : "Refresh profiles"}
            </button>}
            {isHome && value.connections.length > 1 && <Link className="all-profiles-link" href="/profile/">
              <UsersRound size={18} aria-hidden="true" />All profiles ({value.connections.length}){multiGym && ` · ${gyms.size} gyms`}<ChevronRight size={16} aria-hidden="true" />
            </Link>}
            {!isHome && !profile && (memberOptions.length > 1 || (membershipPage && selected)) && <label className="live-connection">Member
              <select value={overview ? "" : selected?.id} onChange={event => {
                const id = event.target.value;
                if (membershipPage) {
                  const member = value.connections.find(item => item.id === id);
                  if (member) preference.save(member.gymId);
                  router.push(id ? historyHref(id) : href("/memberships/", gymProfiles[0].id));
                }
                else router.push(href(pathname, id));
              }}>
                {membershipPage && <option value="">All available members</option>}
                {membershipPage && multiGym ? orderedGyms.map(group =>
                  <optgroup key={group[0].gymId} label={group[0].gym}>
                    {group.map(item => <option key={item.id} value={item.id}>{memberOption(item, group)}</option>)}
                  </optgroup>
                ) : memberOptions.map(item => <option key={item.id} value={item.id}>{memberOption(item, gymProfiles)}</option>)}
              </select>
            </label>}
          </div>
        </header>
        {value.offline && <aside className="member-sync">
          <CloudOff size={20} aria-hidden="true" />
          <div role="status"><strong>Couldn’t refresh your gym data</strong>
            <span>{value.syncedAt ? `Some profiles may be unavailable. Last synced ${new Date(value.syncedAt).toLocaleString()}.` : "Try again in a moment to load your gym records."}</span></div>
          <button type="button" className="section-link" disabled={refreshing} onClick={retry}>{refreshing ? "Refreshing…" : "Refresh gym data"}</button>
        </aside>}
        {workouts && <PersonalTraining />}
        {overview && !value.offline && value.connections.length === 1 && <p className="field-note">Missing a pass for someone who shares your number? Ask your gym to check their linked profile and sharing settings.</p>}
        {isHome ? <MemberHome key={selected?.gymId ?? "unlinked"} profiles={gymProfiles} groups={orderedGyms} destination={navHref}
          emptyMessage={requested ? "This gym profile is unavailable." : value.offline ? "Your gym passes will appear after the next successful sync." : "Ask your gym to link your registered mobile number to see your passes."} />
          : shopping ? <CustomerShop />
          : profile ? <ProfileDirectory gyms={gyms} selected={selected} showDetails={!!requestedMember || value.connections.length === 1}
              signingOut={signingOut} logout={logout}
              onSelect={member => {
                preference.save(member.gymId);
                router.replace(href("/profile/", member.id), { scroll: false });
              }} />
          : !selected && value.offline ? null : !selected ? <div className="empty-state">
          {requested ? <><p>This gym profile is unavailable.</p><Button asChild><Link href={pathname}>View available profiles</Link></Button></>
            : <p>No gym profile is linked. Ask your gym to confirm your registered number.</p>}
        </div> : overview ? orderedGyms.map(group => <section className="gym-pass-group" key={group[0].gymId}>
          {multiGym && <div className="section-heading"><h2>{group[0].gym}</h2><span>{group.length} {group.length === 1 ? "profile" : "profiles"}</span></div>}
          <HomePasses profiles={group} />
        </section>)
          : (visits || workouts) && selected.passOnly ? <p className="empty-state">This member shares membership passes only.</p>
          : visits ? <VisitList key={selected.id} connection={selected} />
          : workouts ? <section className="assigned-workouts" aria-labelledby="assigned-heading">
            <div className="section-heading"><h2 id="assigned-heading">Gym-assigned workouts</h2></div>
            <WorkoutList key={selected.id} connection={selected} />
          </section>
          : <Passes key={`${selected.id}:${detailId ?? ""}`} connection={selected} detailId={detailId} after={query.get("after")} />}
      </>}
    </main>
  </>;
}

const passesSchema = memberData(pass);
const detailSchema = z.object({ offline: z.boolean().optional(), asOf: z.iso.datetime({ offset: true }), item: pass });
function ProfilePass({ connection }: { connection: Connection }) {
  return connection.asOf
    ? <HomePass connection={connection} item={connection.effectivePass} asOf={connection.asOf} />
    : <HomePassRead connection={connection} />;
}

function HomePasses({ profiles }: { profiles: Connection[] }) {
  return <section className="membership-grid" aria-label={`Member passes at ${profiles[0].gym}`}>
    {profiles.map(connection => <ProfilePass key={connection.id} connection={connection} />)}
  </section>;
}

function PassWallet({ profiles, emptyMessage }: { profiles: Connection[]; emptyMessage: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  function moveTo(target: number) {
    const element = track.current;
    const slide = element?.children.item(target) as HTMLElement | null;
    if (element && slide) element.scrollTo({ left: slide.offsetLeft, behavior: "auto" });
  }
  function measure() {
    const element = track.current;
    if (!element) return;
    const slides = Array.from(element.children) as HTMLElement[];
    const lastOffset = element.scrollWidth - element.clientWidth;
    let nearest = 0;
    for (let i = 1; i < slides.length; i++) {
      const midpoint = (Math.min(slides[i].offsetLeft, lastOffset) + slides[i-1].offsetLeft) / 2;
      if (element.scrollLeft >= midpoint) nearest = i;
    }
    setIndex(nearest);
  }
  useEffect(() => {
    if (!track.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [profiles.length]);
  return <section className="home-wallet" aria-label="Your passes" aria-roledescription="carousel">
    <div className="section-heading"><h2>Your passes</h2>
      {profiles.length > 1 && <div className="wallet-controls">
        <span aria-live="polite">{index + 1} / {profiles.length}</span>
        <button type="button" aria-label="Previous pass" disabled={!index} onClick={() => moveTo(index-1)}><ChevronLeft size={18} /></button>
        <button type="button" aria-label="Next pass" disabled={index >= profiles.length-1} onClick={() => moveTo(index+1)}><ChevronRight size={18} /></button>
      </div>}
    </div>
    {profiles.length ? <div className="wallet-track" ref={track} onScroll={measure} tabIndex={0} role="group" aria-label="Membership cards"
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return;
        const target = { ArrowLeft: index-1, ArrowRight: index+1, Home: 0, End: profiles.length-1 }[event.key];
        if (target !== undefined) { event.preventDefault(); moveTo(Math.max(0, Math.min(target, profiles.length-1))); }
      }}>
      {profiles.map((connection,i) => <div key={connection.id} className="wallet-slide" role="group" aria-roledescription="slide"
        aria-label={`${i+1} of ${profiles.length}, ${connection.displayName}`}><ProfilePass connection={connection} /></div>)}
    </div> : <p className="empty-state">{emptyMessage}</p>}
  </section>;
}

function MemberHome({ profiles, groups, destination, emptyMessage }: {
  profiles: Connection[]; groups: Connection[][]; destination: (path: string) => string; emptyMessage: string;
}) {
  const log = useMemberRead("/training", trainingData);
  return <><div className="member-home">
    <PassWallet profiles={profiles} emptyMessage={emptyMessage} />
    <div className="home-shortcuts">
      <Link href={destination("/activity/")}><Footprints aria-hidden="true" /><strong>Gym visits</strong><ArrowUpRight size={16} /></Link>
      <Link href={destination("/shop/")}><ShoppingBag aria-hidden="true" /><strong>Shop essentials</strong><ArrowUpRight size={16} /></Link>
    </div>
    <section className="home-training member-training"><img src="/assets/strength.webp" alt="" />
      <div><h2>Workout log</h2><span>Record your training and time spent.</span>
        <Link href={destination("/workouts/")}>Log a workout <ArrowUpRight size={16} /></Link></div>
    </section>
    <section className="home-journal">
      <div className="section-heading"><h2>Recent workouts</h2><Link href={destination("/workouts/")}>View all <ArrowUpRight size={15} /></Link></div>
      {!log.value ? <ReadState status={log.status} retry={log.retry} /> : log.value.sessions.length
        ? <ul>{log.value.sessions.slice(0,3).map(entry => <li key={entry.id}><Dumbbell size={18} aria-hidden="true" />
          <div><strong>{entry.name}</strong><small>{new Date(entry.createdAt).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</small></div>
          <b>{entry.minutes} min</b></li>)}</ul>
        : <p>Your first logged workout will appear here.</p>}
    </section>
  </div>
    {(groups.length > 1 || profiles.length > 1) && <section className="linked-gyms" aria-label="All linked gyms">
      {groups.map(group => <section key={group[0].gymId}>
        <header><h2>{group[0].gym}</h2><span>{group.length} {group.length === 1 ? "profile" : "profiles"}</span></header>
        {group.map(member => <Link key={member.id} href={`/profile/?connection=${member.id}`}>
          <span>{member.displayName}<small>{[member.relationship && relationshipLabels[member.relationship], member.memberNumber].filter(Boolean).join(" · ")}</small></span>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>)}
      </section>)}
    </section>}
  </>;
}

function HomePassRead({ connection }: { connection: Connection }) {
  const { value, status, retry } = useMemberRead(`/connections/${connection.id}/passes`, passesSchema);
  if (!value) return <ReadState status={status} retry={retry} />;
  return <HomePass connection={connection} item={value.items.find(item => item.effective)} asOf={value.asOf} />;
}

function HomePass({ connection, item, asOf }: { connection: Connection; item?: Pass | null; asOf: string }) {
  if (item) return <PassCard connection={connection} item={item} asOf={asOf} home />;
  return <article className="empty-state live-empty-pass">
    {connection.relationship && <p>{relationshipLabels[connection.relationship]}</p>}
    <h2>{connection.displayName}</h2>
    <p>No membership on file.</p>
  </article>;
}

function historyHref(connectionId: string, after?: string) {
  return `/memberships/?connection=${connectionId}&view=history${after ? `&after=${encodeURIComponent(after)}` : ""}`;
}

function Passes({ connection, detailId, after }: { connection: Connection; detailId: string | null; after: string | null }) {
  if (detailId && !z.uuid().safeParse(detailId).success) return <p className="empty-state">This pass is unavailable.</p>;
  return detailId ? <PassDetail connection={connection} id={detailId} /> : <PassList connection={connection} after={after} />;
}
function PassList({ connection, after }: { connection: Connection; after: string | null }) {
  const path = `/connections/${connection.id}/pass-history${after ? `?after=${encodeURIComponent(after)}` : ""}`;
  const { value, status, retry } = useMemberRead(path, passHistory);
  if (!value) return <ReadState status={status} retry={retry} />;
  if (!value.items.length) return <p className="empty-state">No membership is on file for this profile.</p>;
  return <><SavedAt value={value} /><section className="membership-grid" aria-label={`Pass history for ${connection.displayName}`}>
    {value.items.map(item => <PassCard key={item.id} item={item} connection={connection} asOf={value.asOf} />)}
  </section>
    {value.next && <Link className="section-link" href={historyHref(connection.id, value.next)}>Older terms</Link>}
  </>;
}
function PassDetail({ connection, id }: { connection: Connection; id: string }) {
  const { value, status, retry } = useMemberRead(`/connections/${connection.id}/passes/${encodeURIComponent(id)}`, detailSchema);
  return <>
    <Link className="section-link pass-history-link" href={historyHref(connection.id)}><ArrowLeft size={17} aria-hidden="true" /> Pass history for {connection.displayName}</Link>
    {value && <SavedAt value={value} />}{value ? <div className="detail-grid"><PassCard item={value.item} asOf={value.asOf} connection={connection} detail /></div>
      : <ReadState status={status === 400 ? 404 : status} retry={retry} />}
  </>;
}

function SavedAt({ value }: { value: { offline?: boolean; asOf: string } }) {
  return value.offline ? <p role="status" className="field-note">Saved gym record - {new Date(value.asOf).toLocaleString()}</p> : null;
}

function PassCard({ item, connection, asOf, detail, home }: { item: Pass; connection: Connection; asOf: string; detail?: boolean; home?: boolean }) {
  const expiry = Date.parse(item.expiresAt);
  const status = passStatus(item, asOf);
  const statusClass = status.toLowerCase().replaceAll(" ", "-");
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: item.timezone });
  return <article className={`membership-card pass-${statusClass}`}>
    <div className="membership-top">
      <span className="pass-kind"><Fingerprint size={21} aria-hidden="true" />
        {connection.relationship ? relationshipLabels[connection.relationship] : "Member"}
      </span>
      <span className={`status-pill status-${statusClass}`}><i aria-hidden="true" />{status}</span>
    </div>
    <div className="membership-content">
      <p className="pass-plan">{item.plan}</p><h2>{connection.displayName}</h2>
      {item.branch && <p className="pass-location"><MapPin size={15} aria-hidden="true" />{item.branch}</p>}
      {detail && <dl className="detail-list">
        <div><dt>Gym member number</dt><dd>{item.memberNumber}</dd></div>
        <div><dt>Term start</dt><dd>{date.format(new Date(item.startAt))}</dd></div>
        {item.coverageEnd && Date.parse(item.coverageEnd) > expiry &&
          <div><dt>Coverage through</dt><dd>{date.format(Date.parse(item.coverageEnd) - 1)}</dd></div>}
      </dl>}
    </div>
    <div className="membership-bottom">
      <div><span>{item.status === "PENDING" ? "Scheduled end" : "Term end date"}</span><strong>{date.format(expiry - 1)}</strong></div>
      {!detail && <Button asChild variant="ghost" className="pass-button">
        <Link href={`/memberships/?connection=${connection.id}&id=${item.id}`} aria-label={home ? `View pass for ${connection.displayName}` : undefined}>View pass <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </Button>}
    </div>
  </article>;
}

const VisitDashboard = dynamic(() => import("./visit-dashboard"), {
  loading: () => <p role="status" className="empty-state">Loading your visit history…</p>,
});
function VisitList({ connection }: { connection: Connection }) {
  const path = `/connections/${connection.id}/attendance`;
  const { value, status, retry } = useMemberRead(path, attendancePage);
  const [more, setMore] = useState<{ items: Visit[]; nextCursor: string | null; offline?: boolean; asOf: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const cursor = more ? more.nextCursor : value?.nextCursor;
  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    setError(false);
    try {
      const page = await memberRequest(`${path}?cursor=${encodeURIComponent(cursor)}`, attendancePage);
      setMore({ items: [...(more?.items ?? []), ...page.items], nextCursor: page.nextCursor,
        offline: more?.offline || page.offline, asOf: more?.offline ? more.asOf : page.asOf });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  if (!value) return <ReadState status={status} retry={retry} />;
  return <>
    <SavedAt value={value.offline || !more?.offline ? value : more} />
    <VisitDashboard items={more ? [...value.items, ...more.items] : value.items} asOf={value.asOf}
      gym={connection.gym} hasMore={!!cursor} loading={loading} error={error} loadMore={loadMore} />
  </>;
}

const workoutsSchema = memberData(workout);
function WorkoutList({ connection }: { connection: Connection }) {
  const { value, status, retry } = useMemberRead(`/connections/${connection.id}/workouts`, workoutsSchema);
  if (!value) return <ReadState status={status} retry={retry} />;
  if (!value.items.length) return <p className="empty-state">Your gym hasn’t assigned a workout yet.</p>;
  return <section className="live-records"><SavedAt value={value} />
    {value.items.map(item => <details key={item.id}>
      <summary><Dumbbell size={20} aria-hidden="true" /><span><strong>{item.name}</strong>
        <small>{item.exercises.length} {item.exercises.length === 1 ? "exercise" : "exercises"}</small></span><ChevronDown size={18} aria-hidden="true" /></summary>
      {item.description && <p>{item.description}</p>}
      <ol>{item.exercises.map((exercise, index) => <li key={index}>
        <strong>{exercise.name}</strong>
        <span>{[exercise.sets && `${exercise.sets} sets`, exercise.reps && `${exercise.reps} reps`,
          exercise.durationSeconds && `${exercise.durationSeconds}s duration`,
          exercise.restSeconds && `${exercise.restSeconds}s rest`].filter(Boolean).join(" · ")}</span>
        {exercise.instructions && <p>{exercise.instructions}</p>}
      </li>)}</ol>
    </details>)}
  </section>;
}
