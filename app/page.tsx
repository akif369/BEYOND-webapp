"use client";
import { Dashboard } from "@/components/dashboard";
import { FitnessShell } from "@/components/fitness-shell";

export default function Home() {
  return <FitnessShell page="home">{(member) => <Dashboard member={member} />}</FitnessShell>;
}
