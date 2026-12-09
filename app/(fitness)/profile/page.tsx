"use client";

import { ProfilePage } from "@/components/profile";
import { useCurrentMember } from "@/components/fitness-shell";

export default function Profile() {
  return <ProfilePage member={useCurrentMember()} />;
}
