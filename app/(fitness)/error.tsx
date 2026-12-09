"use client";

import { RecoveryScreen } from "@/components/recovery-screen";

export default function FitnessError({ retry, reset }: { retry?: () => void; reset: () => void }) {
  return <RecoveryScreen kind="error" retry={retry ?? reset} />;
}
