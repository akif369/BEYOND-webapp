import { z } from "zod";

export const phoneNumber = z.string().max(32).transform(value => {
  if (!/^[+0-9()\s.-]+$/.test(value)) return "";
  const local = value.replace(/\D/g, "").match(/^(?:(?:00)?91|0)?([6-9][0-9]{9})$/)?.[1];
  return local ? "+91" + local : "";
}).pipe(z.string().regex(/^\+91[6-9][0-9]{9}$/));

const timestamp = z.iso.datetime({ offset: true });
export const connection = z.object({
  id: z.uuid(), gym: z.string(), displayName: z.string(), branch: z.string().nullable(),
});
export const gymConnections = z.array(connection.omit({ id: true }).extend({
  organizationId: z.uuid(), memberId: z.uuid(),
}));
export const pass = z.object({
  id: z.uuid(), plan: z.string(), startAt: timestamp, expiresAt: timestamp, timezone: z.string(),
  status: z.enum(["PENDING", "ACTIVE", "FROZEN", "EXPIRED", "CANCELLED"]), branch: z.string().nullable(),
  memberNumber: z.string(), effective: z.boolean(), coverageEnd: timestamp.nullable(),
});
export const visit = z.object({
  id: z.uuid(), checkInAt: timestamp, checkOutAt: timestamp.nullable(), branch: z.string().nullable(),
});
export const workout = z.object({
  id: z.uuid(), name: z.string(), description: z.string().nullable(), assignedAt: timestamp,
  exercises: z.array(z.object({
    name: z.string(), instructions: z.string().nullable(), sets: z.number().nullable(),
    reps: z.string().nullable(), durationSeconds: z.number().nullable(), restSeconds: z.number().nullable(),
  })),
});
export const memberData = <T extends z.ZodType>(item: T) => z.object({ asOf: timestamp, items: z.array(item) });
export const sessionData = z.object({ connections: z.array(connection) });
export const attendancePage = memberData(visit).extend({ nextCursor: z.string().nullable() });
export type Connection = z.infer<typeof connection>;
export type Pass = z.infer<typeof pass>;
export type Visit = z.infer<typeof visit>;
export type Workout = z.infer<typeof workout>;
