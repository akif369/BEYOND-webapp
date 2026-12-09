"use client";

import { ActivityPage } from "@/components/activity";
import { useCurrentMember } from "@/components/fitness-shell";

export default function Activity() {
  return <ActivityPage member={useCurrentMember()} />;
}
