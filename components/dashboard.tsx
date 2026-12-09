"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, Flame, ShoppingBag, Zap } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, XAxis, Cell, Tooltip } from "recharts";
import { BodyWorkoutCard, WorkoutDrawer } from "@/components/workouts";
import { MembershipDetails, MembershipPass } from "@/components/membership-pass";
import { memberships, workouts, type Member, type Membership, type Workout } from "@/lib/data";
import { useFitness, useMemberData } from "@/lib/store";
import { activitySummary, displayDay, displayToday, useActivityDate } from "@/lib/activity";

export function Dashboard({ member }: { member: Member }) {
  const date = useActivityDate();
  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null);
  return (
    <>
      <section className="welcome-row">
        <div>
          <div className="date-label"><CalendarDays size={14} /> <span>{displayToday(date)}</span></div>
          <h1>Hey, {member.name.split(" ")[0]}<span>.</span></h1>
        </div>
        <Link className="home-shop" href="/shop/"><ShoppingBag size={17} aria-hidden="true" /> Shop</Link>
      </section>
      <div className="dashboard-grid">
        <MembershipCarousel member={member} />
        <ActivityPreview member={member} date={date} />
      </div>
      <section className="workout-section" aria-labelledby="recommended-heading">
        <div className="section-heading">
          <h2 id="recommended-heading">Recommended workouts</h2>
          <Link className="section-link" href="/workouts/">All workouts <ArrowUpRight size={17} /></Link>
        </div>
        <div className="workout-grid">{workouts.map((workout) => <BodyWorkoutCard key={workout.id} workout={workout} onSelect={setSelectedWorkout} />)}</div>
      </section>
      <WorkoutDrawer workout={selectedWorkout} onClose={() => setSelectedWorkout(null)} />
    </>
  );
}

export function MembershipCarousel({ member }: { member: Member }) {
  const passes = memberships[member.id] ?? [];
  const activeMembership = useFitness((state) => state.activeMembership);
  const switchMember = useFitness((state) => state.switchMember);
  const [detail, setDetail] = useState<Membership | null>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const index = Math.max(0, passes.findIndex(({ id }) => id === activeMembership));
  const pass = passes[index];
  const showPass = (position: number) => switchMember(member.id, passes[position].id);
  const move = (step: number) => showPass((index + step + passes.length) % passes.length);

  return (
    <section className="membership-section" aria-label="Your membership carousel" aria-roledescription="carousel">
      <div className="section-heading membership-heading">
        <h2>Your passes</h2>
        <Link className="section-link" href="/memberships/">All passes <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      {pass ? <div className="membership-stage" onTouchStart={(event) => setTouchStart(event.touches[0].clientX)} onTouchEnd={(event) => {
        if (touchStart === null) return;
        const distance = touchStart - event.changedTouches[0].clientX;
        if (Math.abs(distance) > 45) move(distance > 0 ? 1 : -1);
        setTouchStart(null);
      }} onTouchCancel={() => setTouchStart(null)}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={pass.id} className="membership-slide" initial={{ opacity: 0, x: 11 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -11 }} transition={{ duration: 0.16 }} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${passes.length}`}>
            <MembershipPass pass={pass} onView={() => setDetail(pass)} />
          </motion.div>
        </AnimatePresence>
      </div> : <div className="empty-state">No gym memberships are linked to this profile.</div>}
      {passes.length > 1 && <div className="pass-pagination">
        <span aria-live="polite">Pass {index + 1} of {passes.length}</span>
        <div className="carousel-actions">
          <button className="icon-button" type="button" onClick={() => move(-1)} aria-label="Previous membership"><ChevronLeft size={18} aria-hidden="true" /></button>
          <button className="icon-button" type="button" onClick={() => move(1)} aria-label="Next membership"><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
      </div>}
      <MembershipDetails member={member} pass={detail} onClose={() => setDetail(null)} />
    </section>
  );
}

function ActivityPreview({ member, date }: { member: Member; date: string }) {
  const { activity } = useMemberData();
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


