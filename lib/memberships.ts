import { members, memberships, type Member, type Membership } from "@/lib/data";

export type Gym = {
  key: string;
  name: string;
  location: string;
  entries: { person: Member; pass: Membership }[];
};

const validityOrder: Record<Membership["status"], number> = { Active: 0, "Expiring soon": 1, Expired: 2 };
const gymKey = ({ gym, location }: Membership) => JSON.stringify([gym, location]);

export function getMemberGymContext(member: Member, activeMembership: string | null) {
  const memberPasses = memberships[member.id] ?? [];
  const currentPass = memberPasses.find(({ id }) => id === activeMembership) ?? memberPasses[0];
  const gymsByKey = new Map<string, Gym>();

  for (const person of members.filter((candidate) => candidate.phone === member.phone)) {
    for (const pass of memberships[person.id] ?? []) {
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
  return { currentPass, currentGym, gyms };
}
