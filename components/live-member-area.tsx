"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { ArrowUpRight, ChevronLeft, ChevronRight, Dumbbell, Fingerprint, Footprints, MapPin, ShoppingBag } from "lucide-react";
import { CustomerShop, PersonalTraining } from "@/components/customer-workspace";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { jsonPost, MemberApiError, memberRequest } from "@/lib/live-member-api";
import { attendancePage, memberData, pass, passHistory, sessionData, trainingData, workout, type Connection, type Pass, type Visit } from "@/lib/member-api-contract";

const sections = [
  { href: "/", label: "Home" },
  { href: "/memberships/", label: "Passes" },
  { href: "/activity/", label: "Visits" },
  { href: "/workouts/", label: "Workouts" },
  { href: "/shop/", label: "Shop" },
  { href: "/profile/", label: "Profile" },
];
const relationshipLabels = { PRIMARY: "Primary", FAMILY: "Family", FRIEND: "Friend", OTHER: "Other" };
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
  const [result, setResult] = useState<{ path: string; value: T } | null>(null);
  const [error, setError] = useState<{ path: string; status: number } | null>(null);
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => {
    setResult(null);
    setError(null);
    setVersion(value => value + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    memberRequest(path, schema, { signal: controller.signal }).then(
      value => { if (!controller.signal.aborted) setResult({ path, value }); },
      reason => { if (!controller.signal.aborted) setError({ path, status: reason instanceof MemberApiError ? reason.status : 503 }); },
    );
    return () => controller.abort();
  }, [path, schema, version]);
  return { value: result?.path === path ? result.value : undefined, status: error?.path === path ? error.status : null, retry };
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
  const { value, status, retry } = useMemberRead(shopping ? "/account" : "/me?include=passes", sessionData);
  const gyms = groupByGym(value?.connections ?? []);
  const gymOptions = Array.from(gyms.values(), profiles => profiles[0]);
  const requested = query.get("connection");
  const selected = requested ? value?.connections.find(item => item.id === requested) : gymOptions[0];
  const gymProfiles = selected ? gyms.get(selected.gymId) ?? [] : [];
  const isHome = pathname === "/";
  const membershipPage = pathname.startsWith("/memberships");
  const detailId = membershipPage ? query.get("id") : null;
  const history = membershipPage && query.get("view") === "history";
  const overview = membershipPage && !history && !detailId;
  const profile = pathname.startsWith("/profile");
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
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [retry, shopping]);
  useEffect(() => {
    if (status === 401) router.replace(`/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [router, status]);

  function href(base: string, connectionId?: string) {
    return connectionId ? `${base}?connection=${connectionId}` : base;
  }
  function navHref(base: string) {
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
    <header className="app-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="header-wrap"><Brand />
        {value && <nav className="primary-nav desktop-nav" aria-label="Main navigation">
          {sections.map(tab => <Link key={tab.href} href={navHref(tab.href)}
            aria-current={pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href)) ? "page" : undefined}>{tab.label}</Link>)}
        </nav>}
        {value && <Button variant="outline" disabled={signingOut} onClick={() => void logout()}>{signingOut ? "Signing out…" : "Sign out"}</Button>}
      </div>
    </header>
    {value && <nav className="primary-nav mobile-nav" aria-label="Main navigation">
      {sections.map(tab => <Link key={tab.href} href={navHref(tab.href)}
        aria-current={pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href)) ? "page" : undefined}>{tab.label}</Link>)}
    </nav>}
    <main className="main-wrap" id="main-content" tabIndex={-1}>
      {logoutError && <p className="form-error" role="alert">Sign-out failed. Try again.</p>}
      {!value ? <ReadState status={status} retry={retry} /> : <>
        <header className="page-intro page-intro-row membership-intro">
          <div>
            <h1>{shopping ? "Shop" : detailId ? "Member pass" : history ? "Pass history" : profile ? "Profile" : visits ? "Gym visits" : workouts ? "Assigned workouts" : membershipPage ? "Memberships" : selected ? `Hi, ${gymProfiles[0]?.displayName ?? selected.displayName}` : "Your membership"}<span>.</span></h1>
            {selected && <p>{selected.gym}{selected.branch ? ` · ${selected.branch}` : ""}</p>}
          </div>
          <div className="live-selectors">
            {gymOptions.length > 1 && <label className="live-connection">Gym
              <select value={selected?.gymId ?? ""} onChange={event => {
                const next = gyms.get(event.target.value)?.[0];
                if (next) router.push(href(membershipPage ? "/memberships/" : pathname, next.id));
              }}>
                {!selected && <option value="" disabled>Choose a gym</option>}
                {gymOptions.map(item => {
                  const duplicates = gymOptions.filter(gym => gym.gym === item.gym);
                  const branch = duplicates.length > 1 ? item.branch : null;
                  const number = duplicates.filter(gym => gym.branch === item.branch).length > 1 ? item.memberNumber : null;
                  return <option key={item.gymId} value={item.gymId}>{[item.gym, branch, number].filter(Boolean).join(" · ")}</option>;
                })}
              </select>
            </label>}
            {!isHome && (memberOptions.length > 1 || (membershipPage && selected)) && <label className="live-connection">Member
              <select value={overview ? "" : selected?.id} onChange={event => {
                const id = event.target.value;
                if (membershipPage) router.push(id ? historyHref(id) : href("/memberships/", gymProfiles[0].id));
                else router.push(href(pathname, id));
              }}>
                {membershipPage && <option value="">All available members</option>}
                {memberOptions.map(item => <option key={item.id} value={item.id}>{memberOption(item, gymProfiles)}</option>)}
              </select>
            </label>}
          </div>
        </header>
        {value.offline && <div role="status" className="field-note">
          {value.syncedAt ? `Gymatrix is offline. Last checked ${new Date(value.syncedAt).toLocaleString()}.` : "Gymatrix is offline. Your gym records will appear after the first successful sync."}
          {" "}<button type="button" className="section-link" onClick={retry}>Refresh gym data</button>
        </div>}
        {workouts && <PersonalTraining />}
        {workouts && selected && <h2>Gym-assigned workouts</h2>}
        {overview && !value.offline && gymProfiles.length === 1 && <p className="field-note">Missing a pass for someone who shares your number? Ask your gym to check their linked profile and sharing settings.</p>}
        {isHome ? <MemberHome key={selected?.gymId ?? "unlinked"} profiles={gymProfiles} destination={navHref}
          emptyMessage={requested ? "This gym profile is unavailable." : value.offline ? "Your gym passes will appear after the next successful sync." : "Ask your gym to link your registered mobile number to see your passes."} />
          : shopping ? <CustomerShop /> : !selected && value.offline ? null : !selected ? <div className="empty-state">
          {requested ? <><p>This gym profile is unavailable.</p><Button asChild><Link href={pathname}>View available profiles</Link></Button></>
            : <p>No gym profile is linked. Ask your gym to confirm your registered number.</p>}
        </div> : overview ? <HomePasses profiles={gymProfiles} />
          : profile ? <section className="empty-state"><strong>{selected.displayName}</strong><p>{selected.gym}</p></section>
          : (visits || workouts) && selected.passOnly ? <p className="empty-state">This member shares membership passes only.</p>
          : visits ? <VisitList key={selected.id} connection={selected} />
          : workouts ? <WorkoutList key={selected.id} connection={selected} />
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
  return <section className="membership-grid" aria-label="Member passes at this gym">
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

function MemberHome({ profiles, destination, emptyMessage }: {
  profiles: Connection[]; destination: (path: string) => string; emptyMessage: string;
}) {
  const log = useMemberRead("/training", trainingData);
  return <div className="member-home">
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
  </div>;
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
    <Link className="section-link mb-4" href={historyHref(connection.id)}>Pass history for {connection.displayName}</Link>
    {value && <SavedAt value={value} />}{value ? <div className="detail-grid"><PassCard item={value.item} asOf={value.asOf} connection={connection} detail /></div>
      : <ReadState status={status === 400 ? 404 : status} retry={retry} />}
  </>;
}

function SavedAt({ value }: { value: { offline?: boolean; asOf: string } }) {
  return value.offline ? <p role="status" className="field-note">Saved gym record - {new Date(value.asOf).toLocaleString()}</p> : null;
}

const labels = { PENDING: "Pending", ACTIVE: "Active", FROZEN: "Frozen", EXPIRED: "Expired", CANCELLED: "Cancelled" };
function PassCard({ item, connection, asOf, detail, home }: { item: Pass; connection: Connection; asOf: string; detail?: boolean; home?: boolean }) {
  const expiry = Date.parse(item.expiresAt);
  const expiring = item.status === "ACTIVE" && expiry - Date.parse(asOf) <= 7 * 86_400_000;
  const status = item.status === "ACTIVE" && expiry <= Date.now() ? "Expired" : expiring ? "Expiring soon" : labels[item.status];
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

const visitTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
function VisitList({ connection }: { connection: Connection }) {
  const path = `/connections/${connection.id}/attendance`;
  const { value, status, retry } = useMemberRead(path, attendancePage);
  const [more, setMore] = useState<{ items: Visit[]; nextCursor: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const cursor = more ? more.nextCursor : value?.nextCursor;
  async function loadMore() {
    if (!cursor) return;
    setLoading(true);
    setError(false);
    try {
      const page = await memberRequest(`${path}?cursor=${encodeURIComponent(cursor)}`, attendancePage);
      setMore({ items: [...(more?.items ?? []), ...page.items], nextCursor: page.nextCursor });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  if (!value) return <ReadState status={status} retry={retry} />;
  if (!value.items.length) return <p className="empty-state">No gym visits recorded yet.</p>;
  return <>
    <SavedAt value={value} /><ul className="live-records">
      {[...value.items, ...(more?.items ?? [])].map(item => <li key={item.id}>
        <strong>{item.branch ?? connection.gym}</strong>
        <span>{visitTime.format(new Date(item.checkInAt))}</span>
        <span>{item.checkOutAt ? `Checked out ${visitTime.format(new Date(item.checkOutAt))}` : "Checked in"}</span>
      </li>)}
    </ul>
    {error && <p role="alert">Couldn’t load more visits.</p>}
    {cursor && <Button variant="outline" disabled={loading} onClick={() => void loadMore()}>{loading ? "Loading…" : "Load more visits"}</Button>}
  </>;
}

const workoutsSchema = memberData(workout);
function WorkoutList({ connection }: { connection: Connection }) {
  const { value, status, retry } = useMemberRead(`/connections/${connection.id}/workouts`, workoutsSchema);
  if (!value) return <ReadState status={status} retry={retry} />;
  if (!value.items.length) return <p className="empty-state">Your gym hasn’t assigned a workout yet.</p>;
  return <section className="live-records"><SavedAt value={value} />
    {value.items.map(item => <details key={item.id}>
      <summary>{item.name}</summary>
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
