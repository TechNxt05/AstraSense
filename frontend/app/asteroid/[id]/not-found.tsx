import { Lookup } from "@/components/ledger/lookup";
import { PageHeader } from "@/components/ledger/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="We don't have a page for that one">
        <p>NASA&apos;s impact risk list doesn&apos;t include that name, now or in the past. It may be a spelling slip. Most asteroids never appear on the list at all.</p>
      </PageHeader>
      <Lookup />
    </div>
  );
}
