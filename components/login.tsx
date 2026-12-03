"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, Phone, ShieldCheck, Zap } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Brand } from "@/components/fitness-shell";
import { Button } from "@/components/ui/button";
import { demoCode, demoPhone, members, normalizePhone } from "@/lib/data";
import { useFitness } from "@/lib/store";

const phoneSchema = z.object({
  phone: z.string().refine((value) => /^\d{10}$/.test(normalizePhone(value)), "Enter a valid 10-digit mobile number."),
});
const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit demo code.") });

export function LoginPage() {
  const [pendingPhone, setPendingPhone] = useState("");
  const router = useRouter();
  const signIn = useFitness((state) => state.signIn);
  const phoneForm = useForm<z.infer<typeof phoneSchema>>({ resolver: zodResolver(phoneSchema), defaultValues: { phone: "" } });
  const codeForm = useForm<z.infer<typeof codeSchema>>({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });

  useEffect(() => { void useFitness.persist.rehydrate(); }, []);

  function complete(phone: string) {
    if (!signIn(phone)) return;
    toast.success("Signed in to BeyondMatrix");
    router.replace("/");
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="login-layout">
        <section className="login-visual" aria-label="BeyondMatrix Fitness Club">
          <img src="/assets/login.webp" alt="" fetchPriority="high" />
          <span className="login-scrim" />
          <Brand href="/login/" />
          <div className="login-visual-copy"><div className="featured-tag"><Zap size={15} fill="currentColor" /> BEYONDMATRIX FITNESS</div><p>Make today<br /><em>count.</em></p></div>
        </section>
        <section className="login-side">
          <motion.div className="login-panel" key={pendingPhone ? "code" : "phone"} initial={{ opacity: 0.7, y: 7 }} animate={{ opacity: 1, y: 0 }}>
            {pendingPhone ? <>
              <button type="button" className="back-button" onClick={() => { setPendingPhone(""); codeForm.reset(); }}><ArrowLeft size={16} /> Change number</button>
              <span className="login-form-icon"><KeyRound size={22} /></span>
              <h1>Enter your code<span>.</span></h1>
              <p>Confirm the demo sign-in for +91 {pendingPhone.slice(0, 5)} {pendingPhone.slice(5)}.</p>
              <form onSubmit={codeForm.handleSubmit(({ code }) => {
                if (code !== demoCode) {
                  codeForm.setError("code", { message: "That code doesn’t match. Try the demo code below." });
                  return;
                }
                complete(pendingPhone);
              })} noValidate>
                <label htmlFor="login-code">Verification code</label>
                <input id="login-code" autoFocus className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" aria-invalid={!!codeForm.formState.errors.code} aria-describedby="code-help" {...codeForm.register("code")} />
                <div id="code-help">{codeForm.formState.errors.code && <p className="form-error" role="alert">{codeForm.formState.errors.code.message}</p>}</div>
                <Button type="submit" className="full-button">Verify and sign in</Button>
                <div className="login-help"><ShieldCheck size={17} /><span>Use <strong>{demoCode}</strong> to sign in. This demo doesn’t send SMS.</span></div>
              </form>
            </> : <>
              <span className="login-form-icon"><Phone size={22} /></span>
              <h1>Welcome back<span>.</span></h1>
              <p>Sign in with your mobile number to access your gym memberships.</p>
              <form onSubmit={phoneForm.handleSubmit(({ phone }) => {
                const normalized = normalizePhone(phone);
                if (!members.some((member) => member.phone === normalized)) {
                  phoneForm.setError("phone", { message: "No demo memberships were found for that number." });
                  return;
                }
                setPendingPhone(normalized);
              })} noValidate>
                <label htmlFor="login-phone">Mobile number</label>
                <div className="phone-field"><span>+91</span><input id="login-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" aria-invalid={!!phoneForm.formState.errors.phone} aria-describedby="phone-help" {...phoneForm.register("phone")} /></div>
                <div id="phone-help">{phoneForm.formState.errors.phone && <p className="form-error" role="alert">{phoneForm.formState.errors.phone.message}</p>}</div>
                <Button type="submit" className="full-button">Continue</Button>
                <Button variant="outline" type="button" className="full-button" onClick={() => complete(demoPhone)}>Open demo account</Button>
                <div className="login-help"><ShieldCheck size={17} /><span>Try <strong>98765 43210</strong> to see three linked members.</span></div>
              </form>
            </>}
          </motion.div>
        </section>
      </main>
    </MotionConfig>
  );
}
