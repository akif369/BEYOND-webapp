"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Clock3, Dumbbell, Heart, Play } from "lucide-react";
import { toast } from "sonner";
import { AppDrawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { workouts, type Workout } from "@/lib/data";
import { useFitness, useMemberData } from "@/lib/store";

const filters = ["All workouts", "Strength", "Mobility", "Cardio", "Saved"];

export function WorkoutsPage() {
  const [filter, setFilter] = useState(filters[0]);
  const [selected, setSelected] = useState<Workout | null>(null);
  const { favorites } = useMemberData();
  const visible = workouts.filter((workout) => filter === filters[0]
    || filter === workout.category || (filter === "Saved" && favorites.includes(workout.id)));

  return (
    <>
      <div className="page-intro">
        <div className="section-kicker"><Dumbbell size={15} /> TRAINING</div>
        <h1>Workouts<span>.</span></h1>
        <p>Choose a session that fits your goals and your schedule.</p>
      </div>
      <div className="featured-workout">
        <div className="featured-image" />
        <div className="featured-content">
          <span className="featured-tag"><Dumbbell size={15} /> Featured workout</span>
          <h2>{workouts[0].title}</h2>
          <p>{workouts[0].description}</p>
          <Button onClick={() => setSelected(workouts[0])}><Play size={16} fill="currentColor" /> View workout</Button>
        </div>
      </div>
      <div className="filter-row" aria-label="Filter workouts">
        {filters.map((name) => <button key={name} type="button" className={filter === name ? "filter-active" : ""} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}
      </div>
      {visible.length ? <div className="workout-grid">{visible.map((workout) => <BodyWorkoutCard key={workout.id} workout={workout} onSelect={setSelected} />)}</div>
        : <div className="empty-state">Save a workout using the heart icon and it’ll appear here.</div>}
      <WorkoutDrawer workout={selected} onClose={() => setSelected(null)} />
    </>
  );
}

export function BodyWorkoutCard({ workout, onSelect }: { workout: Workout; onSelect: (workout: Workout) => void }) {
  const saved = useMemberData().favorites.includes(workout.id);
  const toggle = useFitness((state) => state.toggleFavorite);
  return (
    <article className={`workout-card workout-${workout.id}`}>
      <button className="workout-open" type="button" onClick={() => onSelect(workout)} aria-label={`View ${workout.title}`}>
        <img src={workout.image} alt="" />
        <span className="workout-shade" />
        <span className="workout-category" style={{ background: workout.color }}>{workout.category}</span>
        <div className="workout-copy">
          <div><h3>{workout.title}</h3><span><Clock3 size={13} /> {workout.duration} min <i /> {workout.level}</span></div>
          <span className="workout-arrow"><ArrowUpRight size={19} /></span>
        </div>
      </button>
      <button className="workout-save" type="button" aria-label={saved ? `Unsave ${workout.title}` : `Save ${workout.title}`} aria-pressed={saved} onClick={() => {
        toggle(workout.id);
        toast.success(saved ? "Workout removed from saved" : "Workout saved");
      }}><Heart size={17} fill={saved ? "currentColor" : "none"} /></button>
    </article>
  );
}

export function WorkoutDrawer({ workout, onClose }: { workout: Workout | null; onClose: () => void }) {
  return (
    <AppDrawer open={!!workout} onOpenChange={(open) => !open && onClose()} title={workout?.title ?? "Workout"} description={workout?.description ?? ""}>
      {workout && <WorkoutSession key={workout.id} workout={workout} onClose={onClose} />}
    </AppDrawer>
  );
}

function WorkoutSession({ workout, onClose }: { workout: Workout; onClose: () => void }) {
  const [step, setStep] = useState(-1);
  const record = useFitness((state) => state.recordWorkout);
  const last = step === workout.exercises.length - 1;

  return (
    <div className="workout-session">
      <div className="drawer-meta"><span><Clock3 size={15} /> {workout.duration} min</span><span>{workout.level}</span></div>
      <ol className="exercise-list">
        {workout.exercises.map((exercise, index) => (
          <li key={exercise} aria-current={step === index ? "step" : undefined}><span>{index < step ? <Check size={15} /> : index + 1}</span>{exercise}</li>
        ))}
      </ol>
      <Button className="full-button" onClick={() => {
        if (!last) {
          setStep(step + 1);
          return;
        }
        record(workout.title, workout.duration);
        toast.success("Workout logged", { description: `${workout.duration} minutes added to your activity.` });
        onClose();
      }}>
        {step < 0 ? <><Play size={16} /> Start workout</> : last ? <><Check size={16} /> Finish and log workout</> : "Next exercise"}
      </Button>
    </div>
  );
}
