"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Dumbbell, Ticket, Activity } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { demoPhone } from "@/lib/data";
import { useFitness } from "@/lib/store";
import { demoMode } from "@/lib/live-member-api";

export default function GetStarted() {
  const router = useRouter();
  const signIn = useFitness((state) => state.signIn);
  const phone = useFitness((state) => state.phone);
  const [ready, setReady] = useState(false);
  useEffect(() => { if (demoMode) Promise.resolve(useFitness.persist.rehydrate()).finally(() => setReady(true)); }, []);
  return <main className="start-page">
    <header><Brand href="/get-started/" /><Link href="/login/" className="section-link">Member sign in <ArrowRight size={16} /></Link></header>
    <section className="start-hero">
      <img src="/assets/login.webp" alt="" fetchPriority="high" />
      <div className="start-copy"><p className="start-label">Gymatrix member app</p><h1>Your gym.<br/>Your training<span>.</span></h1>
        <p>Open your membership pass, see your gym visits and follow your assigned workouts.</p>
        <div className="start-actions"><Button asChild><Link href={ready && phone ? "/" : "/login/"}>{ready && phone ? "Open dashboard" : "Get started"} <ArrowRight size={17}/></Link></Button>
          {demoMode && ready && !phone && <button onClick={() => { if (signIn(demoPhone)) router.push("/"); }}>Explore demo</button>}</div>
      </div>
    </section>
    <div className="start-features"><div><Ticket/><span><strong>Gym passes</strong><small>Membership status</small></span></div><div><Dumbbell/><span><strong>Workouts</strong><small>Exercise plans from your gym</small></span></div><div><Activity/><span><strong>Gym visits</strong><small>Check-in history</small></span></div></div>
  </main>;
}
