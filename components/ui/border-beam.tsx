import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

// Magic UI Border Beam, styled for the featured gym pass.
export function BorderBeam({ className, ...props }: ComponentProps<"span">) {
  return <span aria-hidden="true" className={cn("border-beam", className)} {...props}><span /></span>;
}
