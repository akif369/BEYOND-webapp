"use client";

import { Building2, Check, ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Member } from "@/lib/data";
import { useMemberGymContext } from "@/lib/memberships";
import { useFitness } from "@/lib/store";

export function GymSwitcher({ member, compact = false }: { member: Member; compact?: boolean }) {
  const switchMember = useFitness((state) => state.switchMember);
  const { currentGym, gyms } = useMemberGymContext(member);
  const selectGym = (key: string) => {
    if (key === currentGym?.key) return;
    const gym = gyms.find((gym) => gym.key === key);
    const entry = gym?.entries.find(({ person }) => person.id === member.id) ?? gym?.entries[0];
    if (entry) switchMember(entry.person.id, entry.pass.id);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={compact ? "gym-trigger gym-compact" : "gym-trigger"} aria-label={currentGym ? `Gyms, selected ${currentGym.name}` : "Gyms"}>
          <Building2 className="gym-trigger-icon" size={18} aria-hidden="true" />
          <span className="gym-trigger-label">Gyms</span>
          {!compact && currentGym && <strong className="gym-trigger-name">{currentGym.name}</strong>}
          <ChevronDown className="gym-chevron" size={14} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="gym-menu" collisionPadding={10}>
        {gyms.length ? (
          <DropdownMenuRadioGroup aria-label="Gyms" value={currentGym?.key} onValueChange={selectGym}>
            {gyms.map((gym) => (
              <DropdownMenuRadioItem className="gym-option" key={gym.key} value={gym.key}>
                <span>{gym.name}</span>
                {gym.key === currentGym?.key && <Check className="gym-menu-check" size={17} aria-hidden="true" />}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        ) : <DropdownMenuLabel>No gym memberships are linked to this account.</DropdownMenuLabel>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
