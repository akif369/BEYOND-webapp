import Link from "next/link";
import { Zap } from "lucide-react";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="BeyondMatrix home">
      <span className="brand-mark"><Zap size={22} fill="currentColor" strokeWidth={2.4} aria-hidden="true" /></span>
      <span className="brand-text">Beyond<span>Matrix</span><small>FITNESS CLUB</small></span>
    </Link>
  );
}
