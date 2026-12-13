import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="BeyondMatrix home">
      <img className="brand-mark" src="/icon.png" alt="" width={38} height={38} />
      <span className="brand-text">Beyond<span>Matrix</span><small>BY GYMATRIX</small></span>
    </Link>
  );
}
