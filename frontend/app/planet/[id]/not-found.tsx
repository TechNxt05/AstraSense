import { Lookup } from "@/components/ledger/lookup";
import { PageHeader } from "@/components/ledger/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="We don't have a page for that one">
        <p>It isn&apos;t in the TESS candidate list. Check the number: it should look like TOI-700.01.</p>
      </PageHeader>
      <Lookup />
    </div>
  );
}
