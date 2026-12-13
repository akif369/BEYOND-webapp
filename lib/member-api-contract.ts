import { z } from "zod";

export const phoneNumber = z.string().max(32).transform(value => {
  if (!/^[+0-9()\s.-]+$/.test(value)) return "";
  const local = value.replace(/\D/g, "").match(/^(?:(?:00)?91|0)?([6-9][0-9]{9})$/)?.[1];
  return local ? "+91" + local : "";
}).pipe(z.string().regex(/^\+91[6-9][0-9]{9}$/));

const timestamp = z.iso.datetime({ offset: true });
export const pass = z.object({
  id: z.uuid(), plan: z.string(), startAt: timestamp, expiresAt: timestamp, timezone: z.string(),
  status: z.enum(["PENDING", "ACTIVE", "FROZEN", "EXPIRED", "CANCELLED"]), branch: z.string().nullable(),
  memberNumber: z.string(), effective: z.boolean(), coverageEnd: timestamp.nullable(),
});
const connectionFields = z.object({
  gym: z.string(), displayName: z.string(), branch: z.string().nullable(),
  relationship: z.enum(["PRIMARY", "FAMILY", "FRIEND", "OTHER"]).optional(),
  memberNumber: z.string().optional(),
  passOnly: z.boolean().optional(),
  effectivePass: pass.nullable().optional(), asOf: timestamp.optional(),
});
export const connection = connectionFields.extend({ id: z.uuid(), gymId: z.string() });
export const gymConnections = z.array(connectionFields.extend({
  organizationId: z.uuid(), memberId: z.uuid(),
}));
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
export const memberData = <T extends z.ZodType>(item: T) => z.object({ offline: z.boolean().optional(), asOf: timestamp, items: z.array(item) });
export const gymChoice = connection.pick({ id: true, gymId: true, gym: true, branch: true, memberNumber: true });
export type GymChoice = z.infer<typeof gymChoice>;
export const sessionData = z.object({
  connections: z.array(connection), offline: z.boolean().optional(), syncedAt: timestamp.nullable().optional(),
  preferenceKey: z.string().optional(), gymChoices: z.array(gymChoice).optional(),
});
export const passHistory = memberData(pass).extend({ next: z.uuid().nullable() });
export const attendancePage = memberData(visit).extend({ nextCursor: z.string().nullable() });
export type Connection = z.infer<typeof connection>;
export type Pass = z.infer<typeof pass>;
export type Visit = z.infer<typeof visit>;
export type Workout = z.infer<typeof workout>;
export const product = z.object({ id: z.string(), name: z.string(), price: z.number().int(), image: z.string() });
export const shopData = z.object({
  products: z.array(product),
  requests: z.array(z.object({ id: z.uuid(), name: z.string(), quantity: z.number(), total: z.number(), createdAt: timestamp })),
});
export const trainingData = z.object({ sessions: z.array(z.object({
  id: z.uuid(), name: z.string(), minutes: z.number(), createdAt: timestamp,
})) });
