"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, Flame, ShoppingBag, Zap } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, XAxis, Cell, Tooltip } from "recharts";
import { BodyWorkoutCard } from "@/components/workouts";
import { MembershipPass } from "@/components/membership-pass";
import { workouts, type Member } from "@/lib/data";
import { useMemberGymContext, type Gym } from "@/lib/memberships";
import { assignedWorkoutIds, libraryWorkouts, workoutHref } from "@/lib/training";
import { useMemberData } from "@/lib/store";
import { activitySummary, displayDay, displayToday, useActivityDate, useWorkoutHistory } from "@/lib/activity";

export function Dashboard({ member }: { member: Member }) {
  const date = useActivityDate();
  const { currentPass } = useMemberGymContext(member);
  const { session, routines } = useMemberData();
  const suggestedId = session?.workoutId ?? assignedWorkoutIds(currentPass?.id)[0];
  const suggested = [...libraryWorkouts, ...routines].find((w) => w.id === suggestedId) ?? workouts[0];

  return (
    <>
      <section className="welcome-row">
        <div>
          <div className="date-label"><CalendarDays size={14} /> <span>{displayToday(date)}</span></div>
          <h1>Hey, {member.name.split(" ")[0]}<span>.</span></h1>
        </div>
        <Link className="home-shop" href="/shop/"><ShoppingBag size={17} aria-hidden="true" /> Shop</Link>
      </section>
      <section className="home-training"><img src={suggested.image} alt=""/><div><p>{session ? "Session in progress" : currentPass?.gym ?? "Gym training"}</p><h2>{suggested.title}</h2><span>{suggested.duration} min · {suggested.level}</span><Link href={workoutHref(suggested.id)}>{session ? "Resume workout" : "View training plan"} <ArrowUpRight size={17}/></Link></div></section>
      <div className="dashboard-grid">
        <MembershipCarousel member={member} />
        <ActivityPreview member={member} date={date} />
      </div>
      <section className="workout-section" aria-labelledby="recommended-heading">
        <div className="section-heading">
          <h2 id="recommended-heading">Recommended workouts</h2>
          <Link className="section-link" href="/workouts/">All workouts <ArrowUpRight size={17} /></Link>
        </div>
        <div className="workout-grid">{workouts.map((workout) => <BodyWorkoutCard key={workout.id} workout={workout} />)}</div>
      </section>

    </>
  );
}

export function MembershipCarousel({ member }: { member: Member }) {
  const { currentPass, currentGym } = useMemberGymContext(member);

  return (
    <section className="membership-section" aria-label={currentGym ? `Your passes at ${currentGym.name}` : "Your passes"} aria-roledescription="carousel">
      <div className="section-heading membership-heading">
        <h2>Your passes</h2>
        <Link className="section-link" href="/memberships/">All passes <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      {currentGym ? (
        <GymPasses key={currentPass?.id ?? currentGym.key} entries={currentGym.entries} initialPassId={currentPass?.id} />
      ) : <div className="empty-state">No gym memberships are linked to this account.</div>}
    </section>
  );
}

function GymPasses({ entries, initialPassId }: { entries: Gym["entries"]; initialPassId?: string }) {
  const [selectedPassId, setSelectedPassId] = useState(initialPassId);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const index = Math.max(0, entries.findIndex(({ pass }) => pass.id === selectedPassId));
  const entry = entries[index];
  const { person, pass } = entry;
  const move = (step: number) => setSelectedPassId(entries[(index + step + entries.length) % entries.length].pass.id);

  return (
    <>
      <div className="membership-stage" onTouchStart={(event) => setTouchStart(event.touches[0].clientX)} onTouchEnd={(event) => {
        if (touchStart === null) return;
        const distance = touchStart - event.changedTouches[0].clientX;
        if (Math.abs(distance) > 45) move(distance > 0 ? 1 : -1);
        setTouchStart(null);
      }} onTouchCancel={() => setTouchStart(null)}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={pass.id} className="membership-slide" initial={{ opacity: 0, x: 11 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -11 }} transition={{ duration: 0.16 }} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${entries.length}`}>
            <MembershipPass pass={pass} memberName={person.name} />
          </motion.div>
        </AnimatePresence>
      </div>
      {entries.length > 1 && <div className="pass-pagination">
        <span aria-live="polite">Pass {index + 1} of {entries.length}</span>
        <div className="carousel-actions">
          <button className="icon-button" type="button" onClick={() => move(-1)} aria-label="Previous membership"><ChevronLeft size={18} aria-hidden="true" /></button>
          <button className="icon-button" type="button" onClick={() => move(1)} aria-label="Next membership"><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
      </div>}

    </>
  );
}

function ActivityPreview({ member, date }: { member: Member; date: string }) {
  const activity = useWorkoutHistory(member);
  const { minutes, bars } = activitySummary(member, activity, date);
  const progress = Math.round(minutes / member.goal * 100);

  return (
    <section className="activity-section">
      <div className="section-heading membership-heading">
        <h2>Weekly activity</h2>
        <Link className="section-link" href="/activity/">Full activity <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className="activity-card">
        <div className="activity-top">
          <div className="activity-title"><span><Zap size={15} fill="currentColor" /></span> Active minutes</div>
          <span className="activity-date">This week</span>
        </div>
        <div className="activity-total"><strong>{minutes}</strong><span> / {member.goal} min</span><div className="activity-goal"><Flame size={14} /> {progress}% of goal</div></div>
        <div className="mini-chart" role="img" aria-label={bars.map(({ day, minutes }) => `${day} ${minutes} active minutes`).join(", ")}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <BarChart data={bars} margin={{ top: 3, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickMargin={8} />
              <Tooltip cursor={{ fill: "var(--accent-soft)" }} formatter={(value) => [`${value} min`, "Active"]} contentStyle={{ borderRadius: 12, border: "1px solid var(--line)", color: "var(--ink)" }} labelStyle={{ color: "var(--ink)" }} />
              <Bar dataKey="minutes" maxBarSize={29} radius={[6, 6, 6, 6]} background={{ fill: "var(--surface-soft)", radius: 6 }} isAnimationActive={false}>
                {bars.map(({ day }) => <Cell key={day} fill={day === displayDay(date) ? "var(--accent)" : "var(--chart-secondary)"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="activity-card-footer"><span><Clock3 size={14} aria-hidden="true" /> Weekly goal</span><strong>{member.goal} min</strong></div>
      </div>
    </section>
  );
}


