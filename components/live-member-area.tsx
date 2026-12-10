"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { ArrowUpRight, Fingerprint, MapPin } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { jsonPost, MemberApiError, memberRequest } from "@/lib/live-member-api";
import { attendancePage, memberData, pass, sessionData, workout, type Connection, type Pass, type Visit } from "@/lib/member-api-contract";

const sections = [
  { href: "/", label: "Home" },
  { href: "/memberships/", label: "Passes" },
  { href: "/activity/", label: "Visits" },
  { href: "/workouts/", label: "Workouts" },
  { href: "/profile/", label: "Profile" },
];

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
  const { value, status, retry } = useMemberRead("/me", sessionData);
  const requested = query.get("connection");
  const selected = requested ? value?.connections.find(item => item.id === requested) : value?.connections[0];
  const membershipPage = pathname.startsWith("/memberships");
  const detailId = membershipPage ? query.get("id") : null;
  const profile = pathname.startsWith("/profile");
  const visits = pathname.startsWith("/activity");
  const workouts = pathname.startsWith("/workouts");
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  useEffect(() => {
    function onVisible() { if (document.visibilityState === "visible") retry(); }
    function onPageShow(event: PageTransitionEvent) { if (event.persisted) retry(); }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [retry]);
  useEffect(() => {
    if (status === 401) router.replace(`/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [router, status]);

  function href(base: string, connectionId?: string) {
    return connectionId ? `${base}?connection=${connectionId}` : base;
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
          {sections.map(tab => <Link key={tab.href} href={href(tab.href, selected?.id)}
            aria-current={pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href)) ? "page" : undefined}>{tab.label}</Link>)}
        </nav>}
        {value && <Button variant="outline" disabled={signingOut} onClick={() => void logout()}>{signingOut ? "Signing out…" : "Sign out"}</Button>}
      </div>
    </header>
    {value && <nav className="primary-nav mobile-nav" aria-label="Main navigation">
      {sections.map(tab => <Link key={tab.href} href={href(tab.href, selected?.id)}
        aria-current={pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href)) ? "page" : undefined}>{tab.label}</Link>)}
    </nav>}
    <main className="main-wrap" id="main-content" tabIndex={-1}>
      {logoutError && <p className="form-error" role="alert">Sign-out failed. Try again.</p>}
      {!value ? <ReadState status={status} retry={retry} /> : <>
        <header className="page-intro page-intro-row membership-intro">
          <div>
            <h1>{detailId ? "Member pass" : profile ? "Profile" : visits ? "Gym visits" : workouts ? "Assigned workouts" : membershipPage ? "Memberships" : selected ? `Hi, ${selected.displayName}` : "Your membership"}<span>.</span></h1>
            {selected && <p>{selected.gym}{selected.branch ? ` · ${selected.branch}` : ""}</p>}
          </div>
          {value.connections.length > 1 && <label className="live-connection">Gym profile
            <select value={selected?.id ?? ""} onChange={event => router.push(href(membershipPage ? "/memberships/" : pathname, event.target.value))}>
              {!selected && <option value="" disabled>Choose a profile</option>}
              {value.connections.map(item => <option key={item.id} value={item.id}>{item.displayName} · {item.gym}{item.branch ? ` · ${item.branch}` : ""}</option>)}
            </select>
          </label>}
        </header>
        {!selected ? <div className="empty-state">
          {requested ? <><p>This gym profile is unavailable.</p><Button asChild><Link href={pathname}>View available profiles</Link></Button></>
            : <p>No gym profile is linked. Ask your gym to confirm your registered number.</p>}
        </div> : profile ? <section className="empty-state"><strong>{selected.displayName}</strong><p>{selected.gym}</p></section>
          : visits ? <VisitList key={selected.id} connection={selected} />
          : workouts ? <WorkoutList key={selected.id} connection={selected} />
          : <Passes key={`${selected.id}:${detailId ?? ""}`} connection={selected} detailId={detailId} />}
      </>}
    </main>
  </>;
}

const passesSchema = memberData(pass);
const detailSchema = z.object({ asOf: z.iso.datetime({ offset: true }), item: pass });
function Passes({ connection, detailId }: { connection: Connection; detailId: string | null }) {
  if (detailId && !z.uuid().safeParse(detailId).success) return <p className="empty-state">This pass is unavailable.</p>;
  return detailId ? <PassDetail connection={connection} id={detailId} /> : <PassList connection={connection} />;
}
function PassList({ connection }: { connection: Connection }) {
  const { value, status, retry } = useMemberRead(`/connections/${connection.id}/passes`, passesSchema);
  if (!value) return <ReadState status={status} retry={retry} />;
  if (!value.items.length) return <p className="empty-state">No membership is on file for this profile.</p>;
  return <section className="membership-grid" aria-label="Gym passes">
    {value.items.map(item => <PassCard key={item.id} item={item} connection={connection} asOf={value.asOf} />)}
  </section>;
}
function PassDetail({ connection, id }: { connection: Connection; id: string }) {
  const { value, status, retry } = useMemberRead(`/connections/${connection.id}/passes/${encodeURIComponent(id)}`, detailSchema);
  return <>
    <Link className="section-link mb-4" href={`/memberships/?connection=${connection.id}`}>All passes</Link>
    {value ? <div className="detail-grid"><PassCard item={value.item} asOf={value.asOf} connection={connection} detail /></div>
      : <ReadState status={status === 400 ? 404 : status} retry={retry} />}
  </>;
}

const labels = { PENDING: "Pending", ACTIVE: "Active", FROZEN: "Frozen", EXPIRED: "Expired", CANCELLED: "Cancelled" };
function PassCard({ item, connection, asOf, detail }: { item: Pass; connection: Connection; asOf: string; detail?: boolean }) {
  const expiry = Date.parse(item.expiresAt);
  const expiring = item.status === "ACTIVE" && expiry - Date.parse(asOf) <= 7 * 86_400_000;
  const status = expiring ? "Expiring soon" : labels[item.status];
  const statusClass = status.toLowerCase().replaceAll(" ", "-");
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: item.timezone });
  return <article className={`membership-card pass-${statusClass}`}>
    <div className="membership-top">
      <span className="pass-kind"><Fingerprint size={21} aria-hidden="true" />{connection.displayName}</span>
      <span className={`status-pill status-${statusClass}`}><i aria-hidden="true" />{status}</span>
    </div>
    <div className="membership-content">
      <p className="pass-plan">{item.plan}</p><h2>{connection.gym}</h2>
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
        <Link href={`/memberships/?connection=${connection.id}&id=${item.id}`}>View pass <ArrowUpRight size={16} aria-hidden="true" /></Link>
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
    <ul className="live-records">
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
  return <section className="live-records">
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
