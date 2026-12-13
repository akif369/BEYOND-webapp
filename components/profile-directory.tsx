"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Building2, ChevronRight, Dumbbell, Footprints, History, LogOut, Ticket, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Connection } from "@/lib/member-api-contract";
import { passStatus, relationshipLabels } from "@/lib/profile-display";
import "./profile-directory.css";

const wideLayout = "(min-width: 880px)";
function watchLayout(notify: () => void) {
  const media = window.matchMedia(wideLayout);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function Avatar({ member }: { member: Connection }) {
  const initials = member.displayName.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("");
  return <span className="member-avatar" data-role={member.relationship} aria-hidden="true">
    {initials || <UserRound size={18} />}
  </span>;
}

function relationship(member: Connection) {
  return member.relationship ? relationshipLabels[member.relationship] : "Member";
}

function ProfileDetails({ member }: { member: Connection }) {
  const query = "?connection=" + member.id;
  const pass = member.effectivePass;
  return <section className="directory-details" aria-label={`Profile for ${member.displayName}`} id="selected-profile">
    <div className="member-identity">
      <Avatar member={member} />
      <div><h2>{member.displayName}</h2><p>{relationship(member)}{member.passOnly && " · Pass access only"}</p></div>
    </div>
    <dl className="member-fields">
      <div><dt>Gym</dt><dd>{member.gym}</dd></div>
      {member.branch && <div><dt>Branch</dt><dd>{member.branch}</dd></div>}
      {member.memberNumber && <div><dt>Member number</dt><dd>{member.memberNumber}</dd></div>}
      <div><dt>Plan</dt><dd>{pass?.plan ?? (pass === null ? "No pass on file" : "Unavailable")}</dd></div>
    </dl>
    <div className="directory-links">
      {pass && <Button asChild>
        <Link href={`/memberships/${query}&id=${pass.id}`}><Ticket size={18} aria-hidden="true" />View pass<ArrowUpRight size={16} aria-hidden="true" /></Link>
      </Button>}
      <Link href={`/memberships/${query}&view=history`}><History size={17} aria-hidden="true" />Pass history</Link>
      {!member.passOnly && <>
        <Link href={`/activity/${query}`}><Footprints size={17} aria-hidden="true" />Gym visits</Link>
        <Link href={`/workouts/${query}`}><Dumbbell size={17} aria-hidden="true" />Workouts</Link>
      </>}
    </div>
  </section>;
}

type Props = {
  gyms: Map<string, Connection[]>;
  selected?: Connection;
  showDetails: boolean;
  onSelect: (member: Connection) => void;
  signingOut: boolean;
  logout: () => Promise<void>;
};

export function ProfileDirectory({ gyms, selected, showDetails, onSelect, signingOut, logout }: Props) {
  const wide = useSyncExternalStore(watchLayout, () => window.matchMedia(wideLayout).matches, () => false);
  const [openGyms, setOpenGyms] = useState(() => new Set<string>());
  const selectedOpen = !!selected && openGyms.has(selected.gymId);
  function setGymOpen(gymId: string, open: boolean) {
    setOpenGyms(previous => {
      const next = new Set(previous);
      if (open) next.add(gymId);
      else next.delete(gymId);
      return next;
    });
  }
  const [collapsed, setCollapsed] = useState<string>();
  const openRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (selectedOpen && !wide && showDetails && collapsed !== selected?.id) {
      openRow.current?.scrollIntoView({ block: "nearest" });
    }
  }, [selected?.id, selectedOpen, wide, showDetails, collapsed]);
  return <div className="profile-directory">
    <div>
      {gyms.size > 1 && <nav className="directory-index" aria-label="Jump to gym">
        {Array.from(gyms, ([gymId, profiles]) =>
          <a key={gymId} href={`#gym-${gymId}`} onClick={() => setGymOpen(gymId, true)}>
            {profiles[0].gym}<span>{profiles.length}</span>
          </a>
        )}
      </nav>}
    <div className="directory-groups">
      {!gyms.size && <p className="empty-state">Your gym profiles will appear here when your gym links your number.</p>}
      {Array.from(gyms, ([gymId, profiles]) => {
        const open = openGyms.has(gymId);
        return <section className="directory-group" key={gymId} aria-labelledby={`gym-${gymId}`}>
          <h2>
            <button type="button" className="gym-disclosure" id={`gym-${gymId}`}
              aria-expanded={open} aria-controls={`members-${gymId}`} onClick={() => setGymOpen(gymId, !open)}>
              <Building2 size={19} aria-hidden="true" />
              {profiles[0].gym}
              <span>{profiles.length} {profiles.length === 1 ? "profile" : "profiles"}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </h2>
          <ul id={`members-${gymId}`} hidden={!open}>{open && profiles.map(member => {
            const current = selected?.id === member.id;
            const expanded = current && (wide || (showDetails && collapsed !== member.id));
            const status = member.effectivePass ? passStatus(member.effectivePass, member.asOf) :
              member.effectivePass === null ? "No pass" : "Unavailable";
            return <li key={member.id} ref={expanded ? openRow : undefined}>
              <button type="button" className="directory-row" aria-current={current || undefined}
                aria-expanded={wide ? undefined : expanded} aria-controls={expanded ? "selected-profile" : undefined}
                onClick={() => {
                  if (current && !wide && showDetails) setCollapsed(expanded ? member.id : undefined);
                  else {
                    setCollapsed(undefined);
                    onSelect(member);
                  }
                }}>
                <Avatar member={member} />
                <span className="directory-person">
                  <strong>{member.displayName}</strong>
                  <small>{[relationship(member), member.memberNumber, member.passOnly && "Passes only"].filter(Boolean).join(" · ")}</small>
                </span>
                <span className={`status-pill status-${status.toLowerCase().replaceAll(" ", "-")}`}><i aria-hidden="true" />{status}</span>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
              {!wide && expanded && <ProfileDetails member={member} />}
            </li>;
          })}</ul>
        </section>;
      })}
    </div>
    </div>
    <div className="directory-side">
      {wide && selectedOpen && <ProfileDetails member={selected} />}
      <div className="profile-session">
        <Button variant="outline" onClick={() => void logout()} disabled={signingOut}>
          <LogOut size={17} aria-hidden="true" />{signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    </div>
  </div>;
}
