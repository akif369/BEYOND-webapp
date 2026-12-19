"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, Phone, ShieldCheck } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { demoCode, demoPhone, members, normalizePhone } from "@/lib/data";
import { useFitness } from "@/lib/store";
import { demoMode, jsonPost, MemberApiError, memberRequest } from "@/lib/live-member-api";
import { phoneNumber } from "@/lib/member-api-contract";

const phoneSchema = z.object({
  phone: z.string().refine((value) => phoneNumber.safeParse(value).success, "Enter a valid Indian mobile number."),
});
const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code.") });

export function LoginPage() {
  const [pendingPhone, setPendingPhone] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "sms">("sms");
  const [challengeId, setChallengeId] = useState("");
  const [sending, setSending] = useState(false);
  const codeHeading = useRef<HTMLHeadingElement>(null);
  const router = useRouter();
  const signIn = useFitness((state) => state.signIn);
  const phoneForm = useForm<z.infer<typeof phoneSchema>>({ resolver: zodResolver(phoneSchema), defaultValues: { phone: "" } });
  const codeForm = useForm<z.infer<typeof codeSchema>>({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });

  useEffect(() => {
    if (demoMode) void useFitness.persist.rehydrate();
    else useFitness.persist.clearStorage();
  }, []);

  useEffect(() => {
    if (pendingPhone) codeHeading.current?.focus();
  }, [pendingPhone]);

  function complete(phone: string) {
    if (!demoMode) return;
    if (!signIn(phone)) return;
    toast.success("Signed in to BeyondMatrix");
    router.replace("/");
  }

  async function sendCode(phone: string) {
    setSending(true);
    try {
      const { challengeId: id, channel: sentBy } = await memberRequest("/auth/challenges",
        z.object({ challengeId: z.uuid(), channel: z.enum(["whatsapp", "sms"]).catch("sms").default("sms") }), jsonPost({ phone }));
      setChallengeId(id);
      setChannel(sentBy);
      setPendingPhone(phone);
      codeForm.reset();
    } catch (error) {
      const message = error instanceof MemberApiError && error.status === 429
        ? "Please wait before requesting another code." : "We couldn’t send a code. Try again shortly.";
      if (pendingPhone) codeForm.setError("code", { message });
      else phoneForm.setError("phone", { message });
    } finally {
      setSending(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="login-layout">
        <section className="login-side">
          <Brand href="/login/" />
          <motion.div className="login-panel" key={pendingPhone ? "code" : "phone"} initial={{ opacity: 0.7, y: 7 }} animate={{ opacity: 1, y: 0 }}>
            {pendingPhone ? <>
              <button type="button" className="back-button" disabled={codeForm.formState.isSubmitting || sending} onClick={() => { setPendingPhone(""); codeForm.reset(); }}><ArrowLeft size={16} /> Change number</button>
              <span className="login-form-icon"><KeyRound size={22} /></span>
              <h1 ref={codeHeading} tabIndex={-1}>Enter your code</h1>
              <p>{demoMode ? "Confirm the demo sign-in for" : channel === "whatsapp" ? "Enter the code we sent on WhatsApp to" : "Enter the code sent to"} +91 {pendingPhone.slice(0, 5)} {pendingPhone.slice(5)}.</p>
              <form onSubmit={codeForm.handleSubmit(async ({ code }) => {
                if (demoMode) {
                  if (code === demoCode) complete(pendingPhone);
                  else codeForm.setError("code", { message: "That code doesn’t match. Try the demo code below." });
                  return;
                }
                try {
                  await memberRequest(`/auth/challenges/${challengeId}/verify`, z.undefined(), jsonPost({ code }));
                  const next = new URLSearchParams(window.location.search).get("next");
                  const safePath = next && /^\/(?:memberships|activity|workouts|shop|profile)(?:\/|\?|$)/.test(next) && !next.includes("\\");
                  router.replace(safePath ? next : "/");
                } catch (error) {
                  codeForm.setError("code", { message: error instanceof MemberApiError && error.status === 400
                    ? "That code is incorrect or expired." : "We couldn’t verify the code. Try again shortly." });
                }
              })} noValidate>
                <label htmlFor="login-code">Verification code</label>
                <input id="login-code" className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" aria-invalid={!!codeForm.formState.errors.code} aria-describedby="code-help" {...codeForm.register("code")} />
                <div id="code-help">{codeForm.formState.errors.code && <p className="form-error" role="alert">{codeForm.formState.errors.code.message}</p>}</div>
                <Button type="submit" className="full-button" disabled={codeForm.formState.isSubmitting || sending}>{codeForm.formState.isSubmitting ? "Verifying…" : "Verify and sign in"}</Button>
                {demoMode ? <div className="login-help"><ShieldCheck size={17} /><span>Use <strong>{demoCode}</strong> to sign in. This demo doesn’t send SMS.</span></div>
                  : <Button type="button" variant="outline" className="full-button" disabled={sending || codeForm.formState.isSubmitting} onClick={() => void sendCode(pendingPhone)}>{sending ? "Sending…" : "Resend code"}</Button>}
              </form>
            </> : <>
              <span className="login-form-icon"><Phone size={22} /></span>
              <h1>Sign in</h1>
              <p>Sign in with your mobile number to access your gym memberships.</p>
              {!demoMode && <p className="login-note">We’ll send a sign-in code, and updates about your requests, on WhatsApp or SMS.</p>}
              <form onSubmit={phoneForm.handleSubmit(async ({ phone }) => {
                if (!demoMode) return sendCode(phoneNumber.parse(phone).slice(3));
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
                <Button type="submit" className="full-button" disabled={sending || phoneForm.formState.isSubmitting}>{sending ? "Sending…" : "Continue"}</Button>
                {demoMode && <><Button variant="outline" type="button" className="full-button" onClick={() => complete(demoPhone)}>Open demo account</Button>
                  <div className="login-help"><ShieldCheck size={17} /><span>Try <strong>98765 43210</strong> to see three linked members.</span></div></>}
              </form>
            </>}
          </motion.div>
        </section>
        <aside className="login-visual" aria-hidden="true">
          <img src="/assets/login.webp" alt="" />
          <span className="login-scrim" />
        </aside>
      </main>
    </MotionConfig>
  );
}
