import { memberships } from "@/lib/data";
import { PassDetailsPage } from "@/components/pass-details";

export function generateStaticParams() {
  return Object.values(memberships).flat().map(({ id }) => ({ passId: id }));
}
export default async function Page({ params }: { params: Promise<{ passId: string }> }) {
  return <PassDetailsPage passId={(await params).passId} />;
}
