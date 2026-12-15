import { Suspense } from "react";
import { CompatPlayground } from "@/components/CompatPlayground";
import { Loading } from "@/components/app/ui";

export default function DevelopersWCompatPage() {
  return (
    <Suspense fallback={<Loading label="Loading @muxflow/w-compat CAP-84 Lab…" />}>
      <CompatPlayground />
    </Suspense>
  );
}
