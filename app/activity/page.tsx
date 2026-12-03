"use client";
import { ActivityPage } from "@/components/activity";
import { FitnessShell } from "@/components/fitness-shell";

export default function Activity() {
  return <FitnessShell page="activity">{(member) => <ActivityPage member={member} />}</FitnessShell>;
}
