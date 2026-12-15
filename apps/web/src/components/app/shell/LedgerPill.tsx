"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface LedgerState {
  status: "connecting" | "live" | "offline";
  protocolVersion: number;
  latestLedger: number | null;
}

const POLL_MS = 15_000;

export function LedgerPill() {
  const [state, setState] = useState<LedgerState>({
    status: "connecting",
    protocolVersion: 30,
    latestLedger: null,
  });

  useEffect(() => {
    let active = true;
    const poll = () => {
      fetch("/api/treasury", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("RPC"))))
        .then((json: { network?: { latestLedger?: number; protocolVersion?: number } }) => {
          if (!active) return;
          setState({
            status: "live",
            protocolVersion: json.network?.protocolVersion ?? 30,
            latestLedger: json.network?.latestLedger ?? null,
          });
        })
        .catch(() => {
          if (!active) return;
          setState((prev) => ({
            ...prev,
            status: prev.latestLedger ? "live" : "offline",
          }));
        });
    };
    poll();
    const timer = window.setInterval(poll, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const dot =
    state.status === "live"
      ? "app-live bg-arche-accent"
      : state.status === "offline"
        ? "bg-app-alert"
        : "bg-black/30";

  return (
    <Link
      href="/developers/events"
      className="app-focus relative flex h-[36px] shrink-0 items-center border border-dashed border-arche-line bg-arche-bg px-[10px] transition-colors hover:border-arche-accent"
      title={`Stellar Testnet Protocol ${state.protocolVersion} Bell · RPC ${state.status}`}
    >
      <span className="arche-mono app-num flex items-center gap-[7px] text-[11px] leading-none font-medium tracking-[0.02em] text-black">
        <span aria-hidden className={`size-[6px] shrink-0 rounded-full ${dot}`} />
        <span className="opacity-65">TESTNET</span>
        <span aria-hidden className="opacity-30">·</span>
        <span className="text-arche-accent font-semibold">P{state.protocolVersion}</span>
        <span aria-hidden className="hidden sm:inline opacity-30">·</span>
        <span className="hidden sm:inline">
          LEDGER #{state.latestLedger ? state.latestLedger.toLocaleString() : "—"}
        </span>
      </span>
    </Link>
  );
}
