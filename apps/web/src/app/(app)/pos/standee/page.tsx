import React, { Suspense } from "react";
import { Loading } from "@/components/app/ui";
import { StandeeCard } from "@/components/StandeeCard";

export default function PosStandeePage() {
  return (
    <Suspense fallback={<Loading label="Preparing printable A6 standee…" />}>
      <StandeeCard />
    </Suspense>
  );
}
