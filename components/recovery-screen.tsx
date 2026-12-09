import Link from "next/link";
import { ArrowLeft, CircleAlert, RotateCw } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

type RecoveryScreenProps =
  | { kind: "not-found"; standalone: true }
  | { kind: "error"; standalone?: boolean; retry: () => void };

export function RecoveryScreen(props: RecoveryScreenProps) {
  const missing = props.kind === "not-found";
  const panel = (
    <section className="recovery-panel" aria-labelledby="recovery-title">
      <div className="recovery-copy" role={missing ? undefined : "alert"}>
        {missing ? <span className="recovery-mark">404</span> : (
          <span className="recovery-mark" aria-hidden="true"><CircleAlert size={24} /></span>
        )}
        <h1 id="recovery-title">{missing ? "Page not found" : "Something went wrong"}</h1>
        <p>{missing ? "This page may have moved, or the address may be incorrect." : "We couldn’t load this page. Try again or return to Home."}</p>
      </div>
      <div className="recovery-actions">
        {!missing && (
          <Button type="button" onClick={props.retry}><RotateCw size={16} aria-hidden="true" /> Try again</Button>
        )}
        <Button asChild variant={missing ? "primary" : "outline"}>
          <Link href="/"><ArrowLeft size={16} aria-hidden="true" /> Back to Home</Link>
        </Button>
      </div>
    </section>
  );

  if (!props.standalone) return panel;

  return (
    <div className="recovery-page">
      <header className="recovery-header"><div className="header-wrap"><Brand /></div></header>
      <main className="recovery-main">{panel}</main>
    </div>
  );
}
