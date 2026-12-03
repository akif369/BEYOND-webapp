"use client";
import { FitnessShell } from "@/components/fitness-shell";
import { ProfilePage } from "@/components/profile";

export default function Profile() {
  return <FitnessShell page="profile">{(member) => <ProfilePage member={member} />}</FitnessShell>;
}
