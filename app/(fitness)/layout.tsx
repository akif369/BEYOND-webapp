import { FitnessShell } from "@/components/fitness-shell";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { LiveMemberArea } from "@/components/live-member-area";
import { demoMode } from "@/lib/live-member-api";

export default function FitnessLayout({ children }: { children: ReactNode }) {
  return demoMode ? <FitnessShell>{children}</FitnessShell> : <Suspense fallback={<p role="status" className="main-wrap">Opening your member space…</p>}>
    <LiveMemberArea />
  </Suspense>;
}
