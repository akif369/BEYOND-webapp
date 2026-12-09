"use client";

import { useFitness } from "@/lib/store";
import { passesForMember } from "@/lib/member-passes";
import { useActivityDate } from "@/lib/activity";
import { members, type Member, type Membership } from "@/lib/data";

export type Gym = {
  key: string;
  name: string;
  location: string;
  entries: { person: Member; pass: Membership }[];
};

const validityOrder: Record<Membership["status"], number> = { Active: 0, "Expiring soon": 1, Frozen: 2, Expired: 3 };
const gymKey = ({ gym, location }: Membership) => JSON.stringify([gym, location]);

export function useMemberGymContext(member: Member) {
  const activeMembership = useFitness((state) => state.activeMembership);
  const renewals = useFitness((state) => state.renewals);
  const anchor = useFitness((state) => state.seedDate);
  const today = useActivityDate();
  const memberPasses = passesForMember(member.id, renewals, anchor, today);
  const currentPass = memberPasses.find(({ id }) => id === activeMembership) ?? memberPasses[0];
  const gymsByKey = new Map<string, Gym>();

  for (const person of members.filter((candidate) => candidate.phone === member.phone)) {
    for (const pass of passesForMember(person.id, renewals, anchor, today)) {
      const key = gymKey(pass);
      let gym = gymsByKey.get(key);
      if (!gym) {
        gym = { key, name: pass.gym, location: pass.location, entries: [] };
        gymsByKey.set(key, gym);
      }
      gym.entries.push({ person, pass });
    }
  }

  const gyms = Array.from(gymsByKey.values());
  for (const { entries } of gyms) {
    entries.sort((a, b) => validityOrder[a.pass.status] - validityOrder[b.pass.status] || a.person.name.localeCompare(b.person.name));
  }

  const currentGym = (currentPass && gymsByKey.get(gymKey(currentPass))) ?? gyms[0];
  return { currentPass, currentGym, gyms, memberPasses };
}
