"use client";

import { RecoveryScreen } from "@/components/recovery-screen";

export default function AppError({ retry, reset }: { retry?: () => void; reset: () => void }) {
  return <RecoveryScreen kind="error" standalone retry={retry ?? reset} />;
}
