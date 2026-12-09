import { FitnessShell } from "@/components/fitness-shell";
import type { ReactNode } from "react";

export default function FitnessLayout({ children }: { children: ReactNode }) {
  return <FitnessShell>{children}</FitnessShell>;
}
