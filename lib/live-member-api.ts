import type { z } from "zod";

export const demoMode = process.env.NEXT_PUBLIC_MEMBER_MODE === "demo";

export class MemberApiError extends Error {
  constructor(readonly status: number) { super(`Member API returned ${status}`); }
}

export async function memberRequest<T>(path: string, schema: z.ZodType<T>, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, { ...options, cache: "no-store", credentials: "same-origin" });
  if (!response.ok) throw new MemberApiError(response.status);
  return schema.parse(response.status === 204 ? undefined : await response.json());
}

export function jsonPost(body?: object): RequestInit {
  return body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { method: "POST" };
}
