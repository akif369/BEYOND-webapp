"use client";

import { useSyncExternalStore } from "react";
import { ArrowLeftRight, Building2, Check, ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { GymChoice } from "@/lib/member-api-contract";

const preferenceChanged = "beyondmatrix:gym-change";
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(preferenceChanged, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(preferenceChanged, notify);
  };
}

export function usePreferredGym(preferenceKey?: string) {
  const key = preferenceKey && "beyondmatrix:gym:" + preferenceKey;
  const gymId = useSyncExternalStore(subscribe, () => {
    try { return key ? localStorage.getItem(key) : null; }
    catch { return null; }
  }, () => null);

  function save(id: string) {
    if (!key) return;
    try {
      localStorage.setItem(key, id);
      window.dispatchEvent(new Event(preferenceChanged));
    } catch {
      // The connection URL still works when browser storage is disabled.
    }
  }
  return { gymId, save };
}

export function MemberGymSwitcher({ gyms, current, onSwitch }: {
  gyms: GymChoice[]; current?: GymChoice; onSwitch: (choice: GymChoice) => void;
}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <button type="button" className="gym-trigger gym-compact member-gym-trigger"
        aria-label="Switch gym" title={current ? `Switch gym · ${current.gym}` : "Switch gym"}>
        <ArrowLeftRight size={18} className="gym-trigger-icon" aria-hidden="true" />
        <span className="member-gym-name">{current?.gym ?? "Switch gym"}</span>
        <span className="member-gym-action">Switch gym</span>
        <ChevronDown size={14} className="gym-chevron" aria-hidden="true" />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent className="gym-menu member-gym-menu" collisionPadding={12}>
      <DropdownMenuLabel>Switch gym</DropdownMenuLabel>
      <DropdownMenuRadioGroup aria-label="Your gyms" value={current?.gymId ?? ""} onValueChange={id => {
        const choice = gyms.find(gym => gym.gymId === id);
        if (choice) onSwitch(choice);
      }}>
        {gyms.map(gym => {
          const duplicates = gyms.filter(other => other.gym === gym.gym && other.branch === gym.branch);
          const identifier = duplicates.length > 1 && (gym.memberNumber && duplicates.filter(other => other.memberNumber === gym.memberNumber).length === 1
            ? gym.memberNumber : "Gym " + (duplicates.indexOf(gym) + 1));
          const subtitle = [gym.branch, identifier].filter(Boolean).join(" · ");
          return <DropdownMenuRadioItem className="gym-option" key={gym.gymId} value={gym.gymId}>
            <Building2 size={18} aria-hidden="true" />
            <span>{gym.gym}{subtitle && <small>{subtitle}</small>}</span>
            {gym.gymId === current?.gymId && <Check className="gym-menu-check" size={18} aria-hidden="true" />}
          </DropdownMenuRadioItem>;
        })}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}
