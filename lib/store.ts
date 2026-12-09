"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { members, memberships, products, type Workout } from "@/lib/data";
import { addDays, gymDate, resolvePass, seedReference, type Renewals } from "@/lib/member-passes";
import { libraryWorkouts } from "@/lib/training";

export type ActivityEntry = { id: string; title: string; date: string; minutes: number; gym?: string };
type Session = { workoutId: string; step: number; elapsed: number; runningSince: number | null; gym?: string };
type Order = { id: string; date: string; items: { name: string; quantity: number; price: number }[]; total: number };

type MemberData = {
  favorites: string[];
  cart: Record<string, number>;
  activity: ActivityEntry[];
  noticesRead: boolean;
  routines: Workout[];
  session: Session | null;
  orders: Order[];
};
export const emptyMemberData: MemberData = {
  favorites: [], cart: {}, activity: [], noticesRead: false, routines: [], session: null, orders: [],
};
export const sessionTime = (session: Session) => session.elapsed + (session.runningSince === null ? 0 : Math.max(0, Date.now() - session.runningSince));

type FitnessStore = {
  phone: string | null; activeMember: string; activeMembership: string | null;
  memberData: Record<string, MemberData>; renewals: Renewals; seedDate: string;
  signIn: (phone: string) => boolean; signOut: () => void;
  switchMember: (id: string, membershipId?: string) => void;
  toggleFavorite: (id: string) => void; changeQuantity: (id: string, change: number) => void;
  checkout: () => void; readNotices: () => void;
  renewPass: (memberId: string, passId: string) => boolean;
  saveRoutine: (routine: Workout) => void; removeRoutine: (id: string) => void;
  startSession: (id: string) => void; togglePause: () => void; nextExercise: () => void;
  finishSession: (id: string, minutes: number) => void; discardSession: () => void;
  logActivity: (title: string, minutes: number, day: string) => void;
};

export const useFitness = create<FitnessStore>()(persist((set, get) => {
  const updateMember = (update: (data: MemberData) => MemberData) =>
    set(({ activeMember, memberData, phone }) => phone && members.some((p) => p.id === activeMember && p.phone === phone) ? ({
      memberData: { ...memberData, [activeMember]: update(memberData[activeMember] ?? emptyMemberData) },
    }) : {});
  const currentGym = () => {
    const { activeMember, activeMembership } = get();
    const passes = memberships[activeMember] ?? [];
    return (passes.find((p) => p.id === activeMembership) ?? passes[0])?.gym;
  };
  const workoutFor = (data: MemberData, id?: string) => [...libraryWorkouts, ...data.routines].find((w) => w.id === id);
  return {
    phone: null, activeMember: "", activeMembership: null, memberData: {}, renewals: {}, seedDate: seedReference,
    signIn: (phone) => {
      const member = members.find((candidate) => candidate.phone === phone);
      if (!member) return false;
      set({ phone, activeMember: member.id, activeMembership: null });
      return true;
    },
    signOut: () => set({ phone: null, activeMember: "", activeMembership: null }),
    switchMember: (id, membershipId) => {
      if (!members.some((member) => member.id === id && member.phone === get().phone)) return;
      if (membershipId && !memberships[id]?.some(({ id }) => id === membershipId)) return;
      set({ activeMember: id, activeMembership: membershipId ?? null });
    },
    toggleFavorite: (id) => updateMember((data) => ({
      ...data, favorites: data.favorites.includes(id) ? data.favorites.filter((saved) => saved !== id) : [...data.favorites, id],
    })),
    changeQuantity: (id, change) => updateMember((data) => {
      const cart = { ...data.cart };
      const quantity = (cart[id] ?? 0) + change;
      if (quantity > 0) cart[id] = quantity;
      else delete cart[id];
      return { ...data, cart };
    }),
    checkout: () => updateMember((data) => {
      const items = products.filter((p) => data.cart[p.id] > 0).map((p) => ({ name: p.name, quantity: data.cart[p.id], price: p.price }));
      if (!items.length) return data;
      const order = { id: crypto.randomUUID(), date: gymDate(), items, total: items.reduce((sum, i) => sum + i.price * i.quantity, 0) };
      return { ...data, orders: [order, ...data.orders], cart: {} };
    }),
    readNotices: () => updateMember((data) => ({ ...data, noticesRead: true })),
    renewPass: (memberId, passId) => {
      const { phone, renewals, seedDate } = get();
      const base = memberships[memberId]?.find((pass) => pass.id === passId);
      if (!base || !members.some((p) => p.id === memberId && p.phone === phone)) return false;
      const today = gymDate();
      const pass = resolvePass(base, renewals, seedDate, today);
      if (pass.status !== "Expired" && pass.status !== "Expiring soon") return false;
      const validUntil = addDays(pass.expiresOn > today ? pass.expiresOn : today, 30);
      set({ renewals: { ...renewals, [passId]: { passId, validUntil, paidOn: today, amount: base.renewalPrice, receipt: crypto.randomUUID() } } });
      return true;
    },
    saveRoutine: (routine) => updateMember((data) => {
      if (data.session?.workoutId === routine.id) return data;
      const routines = data.routines.some((w) => w.id === routine.id) ? data.routines.map((w) => w.id === routine.id ? routine : w) : [...data.routines, routine];
      return { ...data, routines };
    }),
    removeRoutine: (id) => updateMember((data) => {
      if (data.session?.workoutId === id) return data;
      return { ...data, routines: data.routines.filter((w) => w.id !== id), favorites: data.favorites.filter((saved) => saved !== id) };
    }),
    startSession: (id) => updateMember((data) => data.session || !workoutFor(data, id) ? data : ({
      ...data, session: { workoutId: id, elapsed: 0, step: 0, runningSince: Date.now(), gym: currentGym() },
    })),
    togglePause: () => updateMember((data) => {
      const s = data.session;
      if (!s) return data;
      return { ...data, session: { ...s, elapsed: sessionTime(s), runningSince: s.runningSince === null ? Date.now() : null } };
    }),
    nextExercise: () => updateMember((data) => {
      const s = data.session;
      const workout = workoutFor(data, s?.workoutId);
      if (!s || !workout || s.runningSince === null || s.step >= workout.exercises.length - 1) return data;
      return { ...data, session: { ...s, step: s.step + 1 } };
    }),
    finishSession: (id, minutes) => updateMember((data) => {
      const s = data.session;
      const workout = workoutFor(data, id);
      if (!s || s.workoutId !== id || !workout || s.step !== workout.exercises.length - 1 || !validMinutes(minutes)) return data;
      const log = { id: crypto.randomUUID(), title: workout.title, minutes, date: new Date().toISOString(), gym: s.gym };
      return { ...data, activity: [log, ...data.activity], session: null };
    }),
    discardSession: () => updateMember((data) => ({ ...data, session: null })),
    logActivity: (title, minutes, day) => updateMember((data) => {
      if (!title.trim() || !validMinutes(minutes) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || day > gymDate()) return data;
      const entry = { id: crypto.randomUUID(), title: title.trim(), date: day + "T12:00:00+05:30", minutes, gym: currentGym() };
      return { ...data, activity: [entry, ...data.activity] };
    }),
  };
}, {
  name: "beyondmatrix-fitness-v1", skipHydration: true,
  partialize: ({ phone, activeMember, activeMembership, memberData, renewals, seedDate }) => ({ phone, activeMember, activeMembership, memberData, renewals, seedDate }),
  merge: (persisted, current) => {
    const saved = persisted as Partial<FitnessStore> | undefined;
    const memberData = Object.fromEntries(Object.entries(saved?.memberData ?? {}).map(([id, data]) => [id, { ...emptyMemberData, ...data }]));
    return { ...current, ...saved, memberData, seedDate: saved?.seedDate ?? gymDate() };
  },
}));

function validMinutes(minutes: number) {
  return Number.isInteger(minutes) && minutes > 0 && minutes <= 1440;
}

export function useMemberData() {
  return useFitness((state) => state.memberData[state.activeMember] ?? emptyMemberData);
}
