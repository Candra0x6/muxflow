import React, { Suspense } from "react";
import { Loading } from "@/components/app/ui";
import { PosTerminal } from "@/components/PosTerminal";

export default function PosPage() {
  return (
    <Suspense fallback={<Loading label="Loading MuxFlow POS Terminal…" />}>
      <PosTerminal />
    </Suspense>
  );
}
