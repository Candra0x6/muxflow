import React, { Suspense } from "react";
import { Loading } from "@/components/app/ui";
import { InvoicesView } from "@/components/InvoicesView";

export default function InvoicesPage() {
  return (
    <Suspense fallback={<Loading label="Loading MuxFlow Invoices Ledger…" />}>
      <InvoicesView />
    </Suspense>
  );
}
