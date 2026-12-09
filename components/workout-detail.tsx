"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Clock3, Heart, Pause, Play, Timer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppDrawer } from "@/components/ui/drawer";
import { libraryWorkouts, movementLibrary, workoutHref } from "@/lib/training";
import { sessionTime, useFitness, useMemberData } from "@/lib/store";
import type { Workout } from "@/lib/data";

export function WorkoutDetail() {
  const id = useSearchParams().get("id");
  const { routines } = useMemberData();
  const workout = [...libraryWorkouts,...routines].find((w) => w.id === id);
  return workout ? <Player key={workout.id} workout={workout}/> : <div className="page-intro"><h1>Workout unavailable</h1><Link className="section-link" href="/workouts/">Back to workout library</Link></div>;
}

function Player({ workout }: { workout: Workout }) {
  const router = useRouter();
  const { favorites, session, routines } = useMemberData();
  const { startSession, nextExercise, togglePause, finishSession, toggleFavorite, discardSession, removeRoutine } = useFitness.getState();
  const [preview, setPreview] = useState(0);
  const [confirm, setConfirm] = useState<"end" | "discard" | "delete" | null>(null);
  const [done, setDone] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const active = session?.workoutId === workout.id ? session : null;
  const paused = !!active && active.runningSince === null;
  const index = active?.step ?? preview;
  const name = workout.exercises[index];
  const demo = movementLibrary.find((m) => m.name === name);
  const saved = favorites.includes(workout.id);
  useEffect(() => {
    if (!active) return;
    const tick = () => setElapsed(Math.floor(sessionTime(active)/1000));
    tick();
    if (active.runningSince === null) return;
    const handle = window.setInterval(tick, 1000);
    return () => window.clearInterval(handle);
  }, [active]);
  return <>
    <header className="page-intro"><Link href="/workouts/" className="section-link"><ArrowLeft size={16}/> Workout library</Link>
      <h1>{workout.title}<span>.</span></h1><p>{workout.description}</p></header>
    {done && <div className="completion" role="status"><Check size={18}/><strong>Workout logged</strong><Link href="/activity/" className="section-link">View history →</Link></div>}
    <div className="player-grid">
      <section className="surface-panel player-panel"><div className="player-top"><span>{workout.category} · {workout.level}</span>
        <button className="icon-button" onClick={() => toggleFavorite(workout.id)} aria-label={saved ? "Unsave workout" : "Save workout"} aria-pressed={saved}><Heart size={17} fill={saved ? "currentColor" : "none"}/></button></div>
        {demo && <video key={demo.clip + String(paused)} controls playsInline loop preload="metadata" poster={"/movements/" + demo.clip + ".webp"} aria-label={name + " movement demonstration"} src={"/movements/" + demo.clip + ".mp4"} />}
        <div className="player-caption"><small>Exercise {index + 1} of {workout.exercises.length}</small><h2>{name}</h2>{demo && <p><strong>{demo.dose}</strong> · {demo.cue}</p>}</div>
      </section>
      <section className="surface-panel session-panel"><div className="library-heading"><h2>Session plan</h2><span><Clock3 size={14}/> {workout.duration} min</span></div>
        <ol className="plan-list">{workout.exercises.map((exercise,i) => <li key={exercise}><button disabled={!!active} aria-current={index === i ? "step" : undefined} onClick={() => setPreview(i)}>
          <b>{active && i < index ? <Check size={14}/> : String(i+1).padStart(2,"0")}</b>{exercise}</button></li>)}</ol>
        {active ? <>
          <div className="timer-line"><span><Timer size={16}/> {paused ? "Paused" : "Session time"}</span><b>{Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,"0")}</b></div>
          <div className="session-controls"><Button variant="outline" onClick={togglePause}>{paused ? <Play size={15}/> : <Pause size={15}/>} {paused ? "Resume" : "Pause"}</Button>
            {index === workout.exercises.length - 1 ? <Button onClick={() => setConfirm("end")}>Finish workout</Button> : <Button disabled={paused} onClick={nextExercise}>Next exercise</Button>}</div>
          <button className="section-link" onClick={() => setConfirm("discard")}>Discard session</button>
        </> : session ? <Button asChild className="full-button"><Link href={workoutHref(session.workoutId)}>Return to ongoing session</Link></Button> :
          <Button className="full-button" onClick={() => { setDone(false); startSession(workout.id); }}><Play size={16}/> Start workout</Button>}
        {!active && routines.some((r) => r.id === workout.id) && <div className="routine-actions"><Link className="section-link" href={"/workouts/new/?edit=" + workout.id}>Edit routine</Link><button className="section-link" onClick={() => setConfirm("delete")}>Delete routine</button></div>}
      </section>
    </div>
    <AppDrawer open={!!confirm} onOpenChange={(open) => { if (!open) setConfirm(null); }} title={confirm === "delete" ? "Delete this routine?" : confirm === "discard" ? "Discard this session?" : "Log your workout"} description={workout.title}>
      {confirm === "delete" ? <div className="form-panel"><p>Remove this routine from your library? Your logged sessions stay in daily history.</p><Button variant="outline" onClick={() => setConfirm(null)}>Keep routine</Button><Button onClick={() => { removeRoutine(workout.id); router.replace("/workouts/"); }}>Delete workout</Button></div> : confirm === "discard" ? <div className="form-panel"><p>Your progress in this session will be cleared.</p><Button variant="outline" onClick={() => setConfirm(null)}>Keep training</Button><Button onClick={() => { discardSession(); setConfirm(null); }}>Discard workout</Button></div> :
        <form className="form-panel" onSubmit={(event) => { event.preventDefault(); const minutes = Number(new FormData(event.currentTarget).get("minutes")); finishSession(workout.id, minutes); setConfirm(null); setDone(true); toast.success("Added to daily history"); }}>
          <label>Active minutes<input name="minutes" type="number" min={1} max={1440} required defaultValue={Math.min(1440, Math.max(1, Math.ceil(elapsed/60)))}/></label>
          <Button type="submit"><Check size={16}/> Save to history</Button>
        </form>}
    </AppDrawer>
  </>;
}
