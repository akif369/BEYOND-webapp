"use client";

import Link from "next/link";
import { Building2, Check, ChevronDown, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Avatar, StatusPill } from "@/components/membership-ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Member } from "@/lib/data";
import { getMemberGymContext } from "@/lib/memberships";
import { useFitness } from "@/lib/store";

export function GymSwitcher({ member, compact = false }: { member: Member; compact?: boolean }) {
  const activeMembership = useFitness((state) => state.activeMembership);
  const switchMember = useFitness((state) => state.switchMember);
  const { currentPass, currentGym, gyms } = getMemberGymContext(member, activeMembership);
  const selectGym = (key: string) => {
    if (key === currentGym?.key) return;
    const gym = gyms.find((gym) => gym.key === key);
    const entry = gym?.entries.find(({ person }) => person.id === member.id) ?? gym?.entries[0];
    if (entry) switchMember(entry.person.id, entry.pass.id);
  };

  return (
    <DropdownMenu>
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
        <DropdownMenuRadioGroup aria-label="Gyms" value={currentGym?.key} onValueChange={selectGym}>
          {gyms.map((gym) => (
            <DropdownMenuRadioItem className="gym-option" key={gym.key} value={gym.key} onSelect={(event) => event.preventDefault()}>
              <span className="gym-option-mark" aria-hidden="true"><Building2 size={17} /></span>
              <span className="gym-option-copy"><strong>{gym.name}</strong><small>{gym.location}</small></span>
              {gym.key === currentGym?.key && <Check className="gym-menu-check" size={17} aria-hidden="true" />}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {currentGym ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup aria-label={`Members at ${currentGym.name}`}>
              <DropdownMenuLabel>Members at {currentGym.name}</DropdownMenuLabel>
              <div className="gym-member-cards">
                {currentGym.entries.map(({ person, pass }) => {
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
