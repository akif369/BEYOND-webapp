"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock3, Dumbbell, Heart, Play, Plus, Search } from "lucide-react";
import { useCurrentMember } from "@/components/fitness-shell";
import { Button } from "@/components/ui/button";
import { type Workout } from "@/lib/data";
import { useMemberGymContext } from "@/lib/memberships";
import { assignedWorkoutIds, libraryWorkouts, workoutHref } from "@/lib/training";
import { useFitness, useMemberData } from "@/lib/store";

const filters = ["All workouts", "Gym plan", "Saved", "My routines", "Strength", "Mobility", "Cardio"];
export function WorkoutsPage() {
  const [filter, setFilter] = useState(filters[0]);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const { favorites, routines, session } = useMemberData();
  const { currentPass } = useMemberGymContext(useCurrentMember());
  const assigned = assignedWorkoutIds(currentPass?.id);
  const all = [...libraryWorkouts, ...routines];
  const visible = all.filter((w) =>
    (filter === filters[0] || filter === w.category || (filter === "Gym plan" && assigned.includes(w.id))
    || (filter === "Saved" && favorites.includes(w.id)) || (filter === "My routines" && routines.some((r) => r.id === w.id)))
    && (!level || w.level === level)
    && [w.title, w.category, ...w.exercises].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const featured = all.find((w) => w.id === session?.workoutId) ?? all.find((w) => assigned.includes(w.id)) ?? all[0];
  return <>
    <header className="page-intro page-intro-row"><div><h1>Workouts<span>.</span></h1><p>Your gym plan, exercise guides and personal routines.</p></div>
      <Button asChild><Link href="/workouts/new/"><Plus size={17}/> Create workout</Link></Button></header>
    <section className="featured-workout">
      <img className="training-photo" src={featured.image} alt="" />
      <div className="featured-content"><span className="featured-tag"><Dumbbell size={15}/>{session ? "Session in progress" : currentPass?.gym ?? "Featured workout"}</span>
        <h2>{featured.title}</h2><p>{featured.description}</p><Button asChild><Link href={workoutHref(featured.id)}><Play size={16}/>{session ? "Resume session" : "View workout"}</Link></Button></div>
    </section>
    <header className="library-heading"><h2>Workout library</h2><span>{visible.length} {visible.length === 1 ? "workout" : "workouts"}</span></header>
    <div className="library-controls"><label className="search-box"><Search size={17}/><input type="search" aria-label="Search workouts" placeholder="Search workouts or exercises" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <select className="field" aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value)}><option value="">Any difficulty</option>{["Beginner","Intermediate","All levels"].map((l) => <option key={l}>{l}</option>)}</select></div>
    <div className="filter-row" aria-label="Filter workouts">{filters.map((name) => <button key={name} className={filter === name ? "filter-active" : ""} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}</div>
    {visible.length ? <div className="workout-grid">{visible.map((w) => <BodyWorkoutCard key={w.id} workout={w} />)}</div> :
      <div className="empty-state"><p>{query.trim() || level ? "No workouts match these filters." : filter === "My routines" ? "Create a workout to see it here." : filter === "Saved" ? "Use the heart on a workout to save it here." : "No workouts match these filters."}</p>
        <button className="section-link" onClick={() => { setFilter(filters[0]); setQuery(""); setLevel(""); }}>Browse all workouts <ArrowUpRight size={15}/></button></div>}
  </>;
}
export function BodyWorkoutCard({ workout }: { workout: Workout }) {
  const saved = useMemberData().favorites.includes(workout.id);
  const toggle = useFitness((state) => state.toggleFavorite);
  return <article className={"workout-card workout-" + workout.id}>
    <Link href={workoutHref(workout.id)} className="workout-open" aria-label={"View " + workout.title}>
      <img src={workout.image} alt="" loading="lazy"/><span className="workout-shade"/>
      <span className="workout-category" style={{ background: workout.color }}>{workout.category}</span>
      <div className="workout-copy"><div><h3>{workout.title}</h3><span><Clock3 size={13}/> {workout.duration} min <i/> {workout.level}</span></div><span className="workout-arrow"><ArrowUpRight size={18}/></span></div>
    </Link>
    <button className="workout-save" aria-label={(saved ? "Unsave " : "Save ") + workout.title} aria-pressed={saved} onClick={() => toggle(workout.id)}><Heart size={17} fill={saved ? "currentColor" : "none"}/></button>
  </article>;
}
