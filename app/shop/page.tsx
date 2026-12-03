"use client";
import { FitnessShell } from "@/components/fitness-shell";
import { ShopPage } from "@/components/shop";

export default function Shop() {
  return <FitnessShell page="shop">{() => <ShopPage />}</FitnessShell>;
}
