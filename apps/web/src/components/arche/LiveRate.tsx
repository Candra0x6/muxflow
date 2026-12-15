"use client";

import { useEffect, useState } from "react";
import { stroopsToDecimal } from "@/lib/config";

interface TreasuryTelemetry {
  network?: {
    protocolVersion?: number;
    latestLedger?: number;
  };
  summary?: {
    invoiceCount?: number;
  };
  totals?: {
    totalXlmActiveInBlendRaw?: string;
  };
}

const POLL_MS = 30_000;

export function LiveRate({ fallback, className = "" }: { fallback: string; className?: string }) {
  const [data, setData] = useState<TreasuryTelemetry | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch("/api/treasury", { cache: "no-store" })
        .then((res) => (res.ok ? (res.json() as Promise<TreasuryTelemetry>) : null))
        .then((json) => {
          if (active && json) setData(json);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  if (!data?.summary) return <p className={className}>{fallback}</p>;

  const protocolVersion = data.network?.protocolVersion ?? 30;
  const invoiceCount = data.summary.invoiceCount ?? 0;
  const bXlm = stroopsToDecimal(data.totals?.totalXlmActiveInBlendRaw ?? "0", 7, 2);

  return (
    <p className={className} aria-live="polite">
      LIVE · PROTOCOL {protocolVersion} CAP-84 · 1 CONTRACT · {invoiceCount} SETTLED · {bXlm} bXLM IN BLEND V2
    </p>
  );
}
