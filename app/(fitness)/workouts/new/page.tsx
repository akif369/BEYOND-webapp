"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUp, Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { workouts, type Workout } from "@/lib/data";
import { movementLibrary, workoutHref } from "@/lib/training";
import { useFitness, useMemberData } from "@/lib/store";

export default function WorkoutBuilderPage() {
  return <Suspense fallback={<p role="status">Loading routine…</p>}><WorkoutBuilder /></Suspense>;
}

function WorkoutBuilder() {
  const id = useSearchParams().get("edit");
  const { routines, session } = useMemberData();
  const routine = routines.find((item) => item.id === id);
  if (id && (!routine || session?.workoutId === id)) {
    return <div className="page-intro"><h1>Routine unavailable for editing</h1><Link className="section-link" href="/workouts/">Back to workout library</Link></div>;
  }
  return <RoutineForm routine={routine} key={routine?.id ?? "new"} />;
}

function RoutineForm({ routine }: { routine?: Workout }) {
  const router = useRouter();
  const save = useFitness((s) => s.saveRoutine);
  const [exercises, setExercises] = useState<string[]>(routine?.exercises ?? []);
  const [error, setError] = useState("");
  return <>
    <header className="page-intro"><Link className="section-link" href="/workouts/"><ArrowLeft size={16}/> Workout library</Link><h1>{routine ? "Edit workout" : "Create workout"}<span>.</span></h1><p>Choose your exercises and set the order of your routine.</p></header>
    <form className="detail-grid builder" onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const title = String(data.get("title") ?? "").trim();
      if (!title || !exercises.length) { setError("Enter a workout name and select at least one exercise."); return; }
      const template = workouts.find((w) => w.category === data.get("category")) ?? workouts[0];
      const id = routine?.id ?? crypto.randomUUID();
      save({ ...template, id, title, level: String(data.get("level")), duration: Number(data.get("duration")), exercises, description: "Personal routine · " + exercises.length + " exercises" });
      router.push(workoutHref(id));
    }}>
      <section className="surface-panel"><h2>Exercise library</h2><div className="movement-picker">{movementLibrary.map((m) => {
        const included = exercises.includes(m.name);
        return <button type="button" key={m.clip} aria-pressed={included} onClick={() => {
          setExercises(included ? exercises.filter((x) => x !== m.name) : [...exercises,m.name]); setError("");
        }}><img src={"/movements/" + m.clip + ".webp"} alt=""/><span><strong>{m.name}</strong><small>{m.category}</small></span>{included ? <Check size={18}/> : <Plus size={18}/>}</button>;
      })}</div></section>
      <section className="surface-panel form-panel"><h2>Your routine</h2>
        <label>Workout name<input name="title" defaultValue={routine?.title} required maxLength={64} placeholder="e.g. Morning circuit" /></label>
        <div className="form-pair"><label>Category<select name="category" defaultValue={routine?.category}>{workouts.map((w) => <option key={w.id}>{w.category}</option>)}</select></label>
          <label>Duration (minutes)<input type="number" name="duration" defaultValue={routine?.duration ?? 20} required min={1} max={240}/></label></div>
        <label>Difficulty<select name="level" defaultValue={routine?.level}><option>All levels</option><option>Beginner</option><option>Intermediate</option></select></label>
        <h3>Exercise order</h3>{!exercises.length && <p className="field-note">Select a movement from the library.</p>}
        <ol className="sequence-list">{exercises.map((name,i) => <li key={name}><b>{i+1}</b><span>{name}</span>
          <button type="button" aria-label={"Move " + name + " up"} disabled={!i} onClick={() => { const next = [...exercises]; [next[i-1],next[i]] = [next[i],next[i-1]]; setExercises(next); }}><ArrowUp size={15}/></button>
          <button type="button" aria-label={"Remove " + name} onClick={() => setExercises(exercises.filter((x) => x !== name))}><X size={16}/></button></li>)}</ol>
        {error && <p role="alert" className="form-error">{error}</p>}<Button type="submit">Save workout</Button>
      </section>
    </form>
  </>;
}
