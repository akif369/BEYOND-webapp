"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Activity, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, CreditCard, Dumbbell, Flame, MapPin, Zap } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, XAxis, Cell, Tooltip } from "recharts";
import { BodyWorkoutCard, WorkoutDrawer } from "@/components/workouts";
import { GymSwitcher } from "@/components/gym-switcher";
import { Avatar, StatusPill } from "@/components/membership-ui";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { AppDrawer } from "@/components/ui/drawer";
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
          <p>Here’s what’s happening with your fitness today.</p>
        </div>
        <GymSwitcher member={member} />
      </section>
      <div className="dashboard-grid">
        <MembershipCarousel member={member} />
        <ActivityPreview member={member} date={date} />
      </div>
      <section className="workout-section" aria-labelledby="recommended-heading">
        <div className="section-heading">
          <div><div className="section-kicker"><Dumbbell size={14} /> TRAINING</div><h2 id="recommended-heading">Recommended workouts</h2></div>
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
        <div><div className="section-kicker"><CreditCard size={15} /> GYM ACCESS</div><h2>Your memberships</h2></div>
        {passes.length > 1 && <div className="carousel-actions">
          <button className="icon-button" type="button" onClick={() => move(-1)} aria-label="Previous membership"><ChevronLeft size={18} /></button>
          <button className="icon-button" type="button" onClick={() => move(1)} aria-label="Next membership"><ChevronRight size={18} /></button>
        </div>}
      </div>
      {pass ? <div className="membership-stage" onTouchStart={(event) => setTouchStart(event.touches[0].clientX)} onTouchEnd={(event) => {
        if (touchStart === null) return;
        const distance = touchStart - event.changedTouches[0].clientX;
        if (Math.abs(distance) > 45) move(distance > 0 ? 1 : -1);
        setTouchStart(null);
      }} onTouchCancel={() => setTouchStart(null)}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.article key={pass.id} className={`membership-card pass-${pass.theme}`} initial={{ opacity: 0, x: 11 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -11 }} transition={{ duration: 0.16 }} aria-roledescription="slide" aria-label={`${index + 1} of ${passes.length}`}>
            <img className="membership-image" src={pass.image} alt="" fetchPriority="high" />
            <div className="membership-overlay" />
            <BorderBeam />
            <div className="membership-top">
              <span className="pass-icon"><Dumbbell size={22} /></span>
              <StatusPill status={pass.status} />
            </div>
            <div className="membership-content">
              <p className="pass-plan">{pass.plan}</p>
              <h3>{pass.gym}</h3>
              <p className="pass-location"><MapPin size={14} />{pass.location}</p>
              <div className="membership-divider" />
              <div className="membership-bottom">
                <div><span>{pass.status === "Expired" ? "Expired on" : "Valid until"}</span><strong>{pass.expiry}</strong></div>
                <Button variant="ghost" className="pass-button" onClick={() => setDetail(pass)}>View membership <ArrowUpRight size={15} /></Button>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div> : <div className="empty-state">No gym memberships are linked to this profile.</div>}
      {passes.length > 1 && <div className="carousel-dots" aria-label="Select membership">
        {passes.map((item, position) => <button key={item.id} className={position === index ? "selected" : ""} type="button" aria-label={`Show ${item.gym}`} aria-pressed={position === index} onClick={() => showPass(position)} />)}
      </div>}
      <AppDrawer open={!!detail} onOpenChange={(open) => !open && setDetail(null)} title={detail?.gym ?? "Membership"} description={detail?.plan ?? ""}>
        {detail && <>
          <div className="detail-member"><Avatar member={member} /><strong>{member.name}</strong><StatusPill status={detail.status} /></div>
          <dl className="detail-list">
            <div><dt>Membership ID</dt><dd>{detail.id}</dd></div>
            <div><dt>Gym location</dt><dd>{detail.location}</dd></div>
            <div><dt>{detail.status === "Expired" ? "Expired on" : "Valid until"}</dt><dd>{detail.expiry}</dd></div>
          </dl>
          <Button className="full-button" onClick={() => setDetail(null)}>Done</Button>
        </>}
      </AppDrawer>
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
        <div><div className="section-kicker"><Activity size={15} /> YOUR PROGRESS</div><h2>Weekly activity</h2></div>
        <Link className="icon-button" href="/activity/" aria-label="Open weekly activity"><ArrowUpRight size={18} /></Link>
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
        <div className="activity-card-footer"><span><Clock3 size={14} /> Weekly goal</span><Link href="/activity/">View activity <ArrowUpRight size={14} /></Link></div>
      </div>
    </section>
  );
}


