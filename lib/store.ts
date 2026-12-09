"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { demoPhone, members, memberships } from "@/lib/data";

type ActivityEntry = { id: string; title: string; date: string; minutes: number };
type MemberData = {
  favorites: string[];
  cart: Record<string, number>;
  activity: ActivityEntry[];
  noticesRead: boolean;
};

export const emptyMemberData: MemberData = { favorites: [], cart: {}, activity: [], noticesRead: false };

type FitnessStore = {
  phone: string | null;
  activeMember: string;
  activeMembership: string | null;
  memberData: Record<string, MemberData>;
  signIn: (phone: string) => boolean;
  signOut: () => void;
  switchMember: (id: string, membershipId?: string) => void;
  toggleFavorite: (id: string) => void;
  changeQuantity: (id: string, change: number) => void;
  clearCart: () => void;
  recordWorkout: (title: string, minutes: number) => void;
  readNotices: () => void;
};

export const useFitness = create<FitnessStore>()(persist((set, get) => {
  const updateMember = (update: (data: MemberData) => MemberData) =>
    set(({ activeMember, memberData }) => ({
      memberData: { ...memberData, [activeMember]: update(memberData[activeMember] ?? emptyMemberData) },
    }));

  return {
    phone: demoPhone,
    activeMember: "alex",
    activeMembership: null,
    memberData: {},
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
      ...data,
      favorites: data.favorites.includes(id) ? data.favorites.filter((saved) => saved !== id) : [...data.favorites, id],
    })),
    changeQuantity: (id, change) => updateMember((data) => {
      const cart = { ...data.cart };
      const quantity = (cart[id] ?? 0) + change;
      if (quantity > 0) cart[id] = quantity;
      else delete cart[id];
      return { ...data, cart };
    }),
    clearCart: () => updateMember((data) => ({ ...data, cart: {} })),
    recordWorkout: (title, minutes) => updateMember((data) => ({
      ...data,
      activity: [{ id: crypto.randomUUID(), title, minutes, date: new Date().toISOString() }, ...data.activity],
    })),
    readNotices: () => updateMember((data) => ({ ...data, noticesRead: true })),
  };
}, {
  name: "beyondmatrix-fitness-v1",
  skipHydration: true,
  partialize: ({ phone, activeMember, activeMembership, memberData }) => ({ phone, activeMember, activeMembership, memberData }),
}));

export function useMemberData() {
  return useFitness((state) => state.memberData[state.activeMember] ?? emptyMemberData);
}
