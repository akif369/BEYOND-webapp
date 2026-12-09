import { Suspense } from "react";
import { WorkoutDetail } from "@/components/workout-detail";

export default function Page() {
  return <Suspense fallback={<p role="status">Loading workout…</p>}><WorkoutDetail /></Suspense>;
}
