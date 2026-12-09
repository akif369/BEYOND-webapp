"use client";

import { Dashboard } from "@/components/dashboard";
import { useCurrentMember } from "@/components/fitness-shell";

export default function Home() {
  return <Dashboard member={useCurrentMember()} />;
}
