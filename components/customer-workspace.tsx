"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { jsonPost, memberRequest } from "@/lib/live-member-api";
import { shopData, trainingData } from "@/lib/member-api-contract";

const prices = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const dates = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

function useWorkspace<T>(path: string, schema: z.ZodType<T>) {
  const [data, setData] = useState<T>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [version, setVersion] = useState(0);
  const pending = useRef<{ body: string; id: string } | null>(null);
  const submitting = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    memberRequest(path, schema, { signal: controller.signal })
      .then((value) => {
        if (!controller.signal.aborted) {
          setData(value);
          setError("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Couldn’t load your records.");
      });
    return () => controller.abort();
  }, [path, schema, version]);
  async function save(destination: string, body: object, message: string) {
    if (submitting.current) return false;
    submitting.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    const signature = JSON.stringify(body);
    if (pending.current?.body !== signature)
      pending.current = { body: signature, id: crypto.randomUUID() };
    try {
      await memberRequest(
        destination,
        z.undefined(),
        jsonPost({ ...body, id: pending.current.id }),
      );
      pending.current = null;
      setVersion((v) => v + 1);
      setNotice(message);
      return true;
    } catch {
      setError("Couldn’t confirm your save. Try again.");
      return false;
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const feedback = (
    <>
      {error && (
        <p className="workspace-feedback" role="alert">
          {error}{" "}
          <button
            type="button"
            className="section-link"
            onClick={() => setVersion((v) => v + 1)}
          >
            Refresh records
          </button>
        </p>
      )}
      {notice && <p className="workspace-feedback workspace-success" role="status">{notice}</p>}
      {!error && !data && <p role="status">Loading…</p>}
    </>
  );
  return { data, busy, save, feedback };
}

export function CustomerShop() {
  const { data, busy, save, feedback } = useWorkspace("/shop", shopData);
  return (
    <>
      {feedback}
      <section className="product-grid member-products" aria-label="Products">
        {data?.products.map((item) => (
          <article className="product-card" key={item.id}>
            <div className="product-image">
              <img src={item.image} alt="" loading="lazy" />
            </div>
            <div className="product-content">
              <h2>{item.name}</h2>
              <div>
                <strong>{prices.format(item.price)}</strong>
                <Button
                  disabled={busy}
                  aria-label={`Request ${item.name}`}
                  onClick={() =>
                    void save(
                      "/shop/requests",
                      { productId: item.id, quantity: 1 },
                      "Item request saved.",
                    )
                  }
                >
                  Request item
                </Button>
              </div>
            </div>
          </article>
        ))}
      </section>
      {data && !data.products.length && (
        <p className="empty-state">No products available.</p>
      )}
      {!!data?.requests.length && (
        <section className="surface-panel order-history member-history">
          <h2>Your item requests</h2>
          {data.requests.map((r) => (
            <div className="order-line" key={r.id}>
              <div>
                <strong>{r.name}</strong>
                <small>{r.quantity} item{r.quantity === 1 ? "" : "s"} · {dates.format(new Date(r.createdAt))} · Requested</small>
              </div>
              <b>{prices.format(r.total)}</b>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export function PersonalTraining() {
  const { data, busy, save, feedback } = useWorkspace(
    "/training",
    trainingData,
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (
      await save(
        "/training",
        {
          name: String(fields.get("name")).trim(),
          minutes: Number(fields.get("minutes")),
        },
        "Workout logged.",
      )
    )
      form.reset();
  }
  return (
    <section className="surface-panel workout-log">
      <h2>My workout log</h2>
      <form className="workout-entry" onSubmit={submit}>
        <label className="live-connection">
          Workout
          <input
            name="name"
            required
            maxLength={100}
            placeholder="e.g. Strength training"
          />
        </label>
        <label className="live-connection">
          Minutes
          <input name="minutes" type="number" inputMode="numeric" placeholder="30" required min="1" max="1440" />
        </label>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Log workout"}
        </Button>
      </form>
      {feedback}
      {data && !data.sessions.length && <p className="field-note">Your workouts will appear here after you log them.</p>}
      {data?.sessions.map((s) => (
        <div className="order-line" key={s.id}>
          <div>
            <strong>{s.name}</strong>
            <small>{dates.format(new Date(s.createdAt))}</small>
          </div>
          <b>{s.minutes} min</b>
        </div>
      ))}
    </section>
  );
}
