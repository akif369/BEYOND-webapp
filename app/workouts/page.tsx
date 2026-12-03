"use client";
import { FitnessShell } from "@/components/fitness-shell";
import { WorkoutsPage } from "@/components/workouts";

export default function Workouts() {
  return <FitnessShell page="workouts">{() => <WorkoutsPage />}</FitnessShell>;
}
