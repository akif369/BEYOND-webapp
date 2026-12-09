"use client";

import Link from "next/link";
import { useState } from "react";
import { Building2, Check, ChevronDown, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Avatar, StatusPill } from "@/components/membership-ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { members, memberships, type Member, type Membership } from "@/lib/data";
import { useFitness } from "@/lib/store";

type Gym = {
  key: string;
  name: string;
  location: string;
  entries: { person: Member; pass: Membership }[];
};

const validityOrder: Record<Membership["status"], number> = { Active: 0, "Expiring soon": 1, Expired: 2 };
const gymKey = ({ gym, location }: Membership) => JSON.stringify([gym, location]);

function accountGyms(phone: string) {
  const gyms = new Map<string, Gym>();

  for (const person of members.filter((candidate) => candidate.phone === phone)) {
    for (const pass of memberships[person.id] ?? []) {
      const key = gymKey(pass);
      let gym = gyms.get(key);
      if (!gym) {
        gym = { key, name: pass.gym, location: pass.location, entries: [] };
        gyms.set(key, gym);
      }
      gym.entries.push({ person, pass });
    }
  }

  return Array.from(gyms.values(), (gym) => ({
    ...gym,
    entries: gym.entries.sort((a, b) => validityOrder[a.pass.status] - validityOrder[b.pass.status] || a.person.name.localeCompare(b.person.name)),
  }));
}

export function GymSwitcher({ member, compact = false }: { member: Member; compact?: boolean }) {
  const activeMembership = useFitness((state) => state.activeMembership);
  const switchMember = useFitness((state) => state.switchMember);
  const [browsedGym, setBrowsedGym] = useState<string>();
  const gyms = accountGyms(member.phone);
  const passes = memberships[member.id] ?? [];
  const currentPass = passes.find(({ id }) => id === activeMembership) ?? passes[0];
  const selectedGym = gyms.find(({ key }) => key === browsedGym)
    ?? (currentPass && gyms.find(({ key }) => key === gymKey(currentPass)))
    ?? gyms[0];

  return (
    <DropdownMenu onOpenChange={(open) => { if (!open) setBrowsedGym(undefined); }}>
      <DropdownMenuTrigger asChild>
        <button type="button" className={compact ? "gym-trigger gym-compact" : "gym-trigger"} aria-label={currentPass ? `Gyms, viewing ${currentPass.gym} for ${member.name}` : "Gyms"}>
          <Building2 className="gym-trigger-icon" size={18} aria-hidden="true" />
          <span className="gym-trigger-label">Gyms</span>
          {!compact && currentPass && <strong className="gym-trigger-name">{currentPass.gym}</strong>}
          <ChevronDown className="gym-chevron" size={14} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="gym-menu" collisionPadding={10}>
        <DropdownMenuLabel>Choose a gym</DropdownMenuLabel>
        <DropdownMenuRadioGroup aria-label="Gyms" value={selectedGym?.key} onValueChange={setBrowsedGym}>
          {gyms.map((gym) => (
            <DropdownMenuRadioItem className="gym-option" key={gym.key} value={gym.key} onSelect={(event) => event.preventDefault()}>
              <span className="gym-option-mark" aria-hidden="true"><Building2 size={17} /></span>
              <span className="gym-option-copy"><strong>{gym.name}</strong><small>{gym.location}</small></span>
              {gym.key === selectedGym?.key && <Check className="gym-menu-check" size={17} aria-hidden="true" />}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {selectedGym ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup aria-label={`Members at ${selectedGym.name}`}>
              <DropdownMenuLabel>Members at {selectedGym.name}</DropdownMenuLabel>
              <div className="gym-member-cards">
                {selectedGym.entries.map(({ person, pass }) => {
                  const viewing = person.id === member.id && pass.id === currentPass?.id;
                  return (
                    <DropdownMenuItem className="gym-member-card" key={pass.id} aria-current={viewing ? true : undefined} onSelect={() => {
                      if (viewing) return;
                      switchMember(person.id, pass.id);
                      toast.success(`Now viewing ${person.name} at ${pass.gym}`);
                    }}>
                      <Avatar member={person} />
                      <div className="gym-member-copy">
                        <div className="gym-member-name"><strong>{person.name}</strong>{viewing && <span>Viewing</span>}</div>
                        <p>{pass.plan}</p>
                        <div className="gym-member-validity">
                          <StatusPill status={pass.status} />
                          <span>{pass.status === "Expired" ? "Expired on" : "Valid until"} {pass.expiry}</span>
                        </div>
                      </div>
                    </DropdownMenuItem>
                  );
                })}
              </div>
            </DropdownMenuGroup>
          </>
        ) : <DropdownMenuLabel>No gym memberships are linked to this account.</DropdownMenuLabel>}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/login/"><LogIn size={16} aria-hidden="true" /> Sign in with a phone</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
