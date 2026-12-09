import type { Metadata } from "next";
import { RecoveryScreen } from "@/components/recovery-screen";

export const metadata: Metadata = { title: "Page not found | BeyondMatrix" };

export default function NotFound() {
  return <RecoveryScreen kind="not-found" standalone />;
}
