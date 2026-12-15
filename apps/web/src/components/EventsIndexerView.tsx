"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import { TESTNET_CONFIG, truncateAddress } from "@/lib/config";
import {
  ActionButton,
  AddressLink,
  Badge,
  EmptyState,
  Loading,
  PageHead,
  Panel,
  Stat,
  Table,
  TxLink,
  type BadgeTone,
} from "@/components/app/ui";
import { CopyButton } from "./CopyButton";
import { YieldBadge } from "./YieldBadge";

interface ReconcilerEventItem {
  id: string;
  source: "live_rpc" | "verified_anchor";
  eventType:
    | "sac_transfer_muxed"
    | "muxflow_reconcile"
    | "muxflow_yield_in"
    | "muxflow_yield_out";
  txHash: string;
  explorerUrl: string;
  ledger: number;
  invoiceId: string | null;
  wAddress: string | null;
  assetCode: string;
  assetContractId: string;
  amountRaw: string;
  amountFormatted: string;
  from: string;
  toBaseAddress: string;
  yieldAdapter: "blend_v2_live" | "mock_vault_fallback" | "none";
  settlementPath: string;
}

interface ReconcilerResponse {
  treasuryContractId: string;
  latestLedger: number;
  startLedger: number;
  liveEventsCount: number;
  events: ReconcilerEventItem[];
}

type EventFilter =
  | "all"
  | "sac_transfer_muxed"
  | "muxflow_reconcile"
  | "muxflow_yield_in"
  | "muxflow_yield_out";

const FILTER_OPTIONS: Array<{ id: EventFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "sac_transfer_muxed", label: "sac_transfer_muxed" },
  { id: "muxflow_reconcile", label: "muxflow_reconcile" },
  { id: "muxflow_yield_in", label: "muxflow_yield_in" },
  { id: "muxflow_yield_out", label: "muxflow_yield_out" },
];

function eventBadgeTone(type: ReconcilerEventItem["eventType"]): BadgeTone {
  switch (type) {
    case "sac_transfer_muxed":
      return "accent";
    case "muxflow_reconcile":
      return "emerald";
    case "muxflow_yield_in":
      return "live";
    case "muxflow_yield_out":
      return "expired";
    default:
      return "neutral";
  }
}

function buildCap84EventPayload(ev: ReconcilerEventItem): Record<string, unknown> {
  return {
    id: ev.id,
    protocol: "Stellar Protocol 30 (CAP-84)",
    source: ev.source,
    eventType: ev.eventType,
    ledger: ev.ledger,
    txHash: ev.txHash,
    cap84Decoded: {
      to_muxed_id: ev.invoiceId,
      derived_w_address: ev.wAddress,
      base_contract_id: ev.toBaseAddress,
      strkey_version_byte: ev.wAddress ? "0xb0" : null,
      settlement_path: ev.settlementPath,
    },
    transfer: {
      assetCode: ev.assetCode,
      assetContractId: ev.assetContractId,
      from: ev.from,
      to: ev.toBaseAddress,
      amountRaw: ev.amountRaw,
      amountFormatted: ev.amountFormatted,
    },
    yieldRouting: {
      adapter: ev.yieldAdapter,
    },
    explorerUrl: ev.explorerUrl,
  };
}

export function EventsIndexerView() {
  const [data, setData] = useState<ReconcilerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [filter, setFilter] = useState<EventFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadEvents = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reconciler", { cache: "no-store" });
      if (!res.ok) throw new Error(`Failed to fetch reconciler events (${res.status})`);
      const json = (await res.json()) as ReconcilerResponse;
      setData(json);
      setExpandedId((prev) => prev ?? json.events[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load CAP-84 events");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(false);
  }, [loadEvents]);

  const events = useMemo(() => data?.events ?? [], [data]);

  const countsByType = useMemo(() => {
    const counts: Record<EventFilter, number> = {
      all: events.length,
      sac_transfer_muxed: 0,
      muxflow_reconcile: 0,
      muxflow_yield_in: 0,
      muxflow_yield_out: 0,
    };
    for (const ev of events) {
      counts[ev.eventType] = (counts[ev.eventType] ?? 0) + 1;
    }
    return counts;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter !== "all" && ev.eventType !== filter) return false;
      if (!q) return true;
      return (
        (ev.invoiceId && ev.invoiceId.toLowerCase().includes(q)) ||
        (ev.wAddress && ev.wAddress.toLowerCase().includes(q)) ||
        ev.txHash.toLowerCase().includes(q) ||
        ev.assetCode.toLowerCase().includes(q) ||
        ev.settlementPath.toLowerCase().includes(q)
      );
    });
  }, [events, filter, searchQuery]);

  const treasuryContractId =
    data?.treasuryContractId ?? TESTNET_CONFIG.contracts.muxflowTreasuryId;

  return (
    <div className="flex flex-col gap-[28px]">
      <PageHead
        eyebrow="SOROBAN RPC GETEVENTS · CAP-84 INDEXER"
        title="Events & CAP-84 Indexer"
        description="Real-time Soroban RPC event stream decoding to_muxed_id from SAC transfers and MuxFlowTreasury reconciliation logs."
        aside={
          <>
            {data && data.latestLedger > 0 && (
              <Badge tone="live">
                LEDGERS #{data.startLedger.toLocaleString()}–#{data.latestLedger.toLocaleString()}
              </Badge>
            )}
            <ActionButton
              tone="primary"
              size="small"
              label={refreshing ? "Scanning RPC…" : "Refresh Stream"}
              hoverLabel="Query getEvents"
              onClick={() => void loadEvents(true)}
              disabled={refreshing}
            />
          </>
        }
      />

      {/* Telemetry Summary Panels */}
      <section className="grid grid-cols-1 gap-[18px] md:grid-cols-3">
        <Panel
          eyebrow="01 / TREASURY CONTRACT"
          aside={<CopyButton value={treasuryContractId} label="Copy" />}
        >
          <Stat
            label="Indexed Single Treasury"
            value={truncateAddress(treasuryContractId, 6, 4)}
            sub={
              <AddressLink address={treasuryContractId} kind="contract" className="text-[11px]">
                View on Stellar Expert
              </AddressLink>
            }
          />
        </Panel>

        <Panel
          eyebrow="02 / LIVE RPC WINDOW (5K)"
          aside={<Badge tone="live">PARSESACTRANSFEREVENT()</Badge>}
        >
          <Stat
            label="Live RPC Events Matched"
            value={data ? data.liveEventsCount : "—"}
            unit="events"
            tone="emerald"
            sub="Rolling 5,000-ledger Soroban RPC scan"
          />
        </Panel>

        <Panel
          eyebrow="03 / DISPLAYED RECORDS"
          aside={<Badge tone="neutral">JSON INSPECTOR</Badge>}
        >
          <Stat
            label="Filtered / Total"
            value={`${filteredEvents.length} / ${events.length}`}
            sub="Click any event row to expand decoded CAP-84 JSON"
          />
        </Panel>
      </section>

      {/* Filter & Search Panel */}
      <Panel
        eyebrow="STREAM FILTERS"
        title="Filter CAP-84 Events"
      >
        <div className="flex flex-col gap-[14px] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-[8px]">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              const count = countsByType[opt.id] ?? 0;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`arche-mono app-focus inline-flex h-[34px] cursor-pointer items-center gap-[8px] border px-[12px] text-[12px] font-medium transition-colors ${
                    active
                      ? "border-arche-accent bg-arche-accent text-white"
                      : "border-dashed border-arche-line bg-white text-black/75 hover:border-arche-accent hover:text-black"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`px-[6px] py-[1px] text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "border border-dashed border-arche-line text-app-faint"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-[340px]">
            <Search className="pointer-events-none absolute top-1/2 left-[12px] h-3.5 w-3.5 -translate-y-1/2 text-arche-accent" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by invoiceId, W… address, or txHash…"
              className="wl-field h-[36px] w-full pr-[32px] pl-[34px] text-[12px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="app-focus absolute top-1/2 right-[8px] -translate-y-1/2 cursor-pointer p-[4px] text-app-faint hover:text-black"
                aria-label="Clear filter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </Panel>

      {error && (
        <EmptyState title="RPC query error" tone="alert">
          {error}
        </EmptyState>
      )}

      {/* Live Event Feed Table + Expandable #111111 JSON Inspector */}
      <Panel
        eyebrow="GET /API/RECONCILER"
        title="Decoded Soroban Event Stream"
        description="Inspect SAC transfer to_muxed_id payloads, reconstructed 69-char W… addresses, and Blend v2.1 / MockVault routing."
        aside={<Badge tone="accent">{filteredEvents.length} SHOWN</Badge>}
      >
        {loading ? (
          <Loading label="Querying Stellar Testnet Soroban RPC getEvents…" />
        ) : filteredEvents.length === 0 ? (
          <EmptyState title="No matching CAP-84 events">
            No events matched the selected event filter or search query. Clear filters or refresh the live RPC stream.
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <th className="w-[28px]" />
                <th>Event Type</th>
                <th>Invoice / to_muxed_id</th>
                <th>Amount &amp; Yield</th>
                <th>Ledger</th>
                <th>Source</th>
                <th className="text-right">Transaction</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.map((ev) => {
                const isExpanded = expandedId === ev.id;
                const payloadJson = isExpanded
                  ? JSON.stringify(buildCap84EventPayload(ev), null, 2)
                  : "";

                return (
                  <React.Fragment key={ev.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                      className={`cursor-pointer transition-colors ${
                        isExpanded ? "bg-app-wash" : "hover:bg-black/[0.02]"
                      }`}
                    >
                      <td className="align-top text-arche-accent">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-app-faint" />
                        )}
                      </td>
                      <td className="align-top">
                        <Badge tone={eventBadgeTone(ev.eventType)}>{ev.eventType}</Badge>
                        <div className="mt-[4px] max-w-[230px] truncate text-[11px] text-app-faint">
                          {ev.settlementPath}
                        </div>
                      </td>
                      <td className="align-top">
                        {ev.invoiceId ? (
                          <div>
                            <div className="font-semibold text-black">
                              to_muxed_id: {ev.invoiceId}
                            </div>
                            {ev.wAddress && (
                              <div className="mt-[3px] text-[11px] text-app-muted">
                                {truncateAddress(ev.wAddress, 8, 6)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-app-faint">Treasury-level event</span>
                        )}
                      </td>
                      <td className="align-top">
                        <div className="font-semibold text-black">
                          {ev.amountFormatted} {ev.assetCode}
                        </div>
                        <div className="mt-[4px]">
                          <YieldBadge adapter={ev.yieldAdapter} compact />
                        </div>
                      </td>
                      <td className="align-top text-app-muted">
                        {ev.ledger > 0 ? `#${ev.ledger.toLocaleString()}` : "Anchored"}
                      </td>
                      <td className="align-top">
                        {ev.source === "live_rpc" ? (
                          <Badge tone="live">LIVE RPC</Badge>
                        ) : (
                          <Badge tone="neutral">VERIFIED ANCHOR</Badge>
                        )}
                      </td>
                      <td
                        className="align-top text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <TxLink hash={ev.txHash} label={truncateAddress(ev.txHash, 6, 4)} />
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td colSpan={7} className="whitespace-normal py-[14px]!">
                          <div className="arche-code arche-mono bg-[#111111] text-white">
                            <div className="flex flex-wrap items-center justify-between gap-[10px] border-b border-dashed border-white/20 px-[16px] py-[10px]">
                              <div className="flex flex-wrap items-center gap-[10px] text-[11px]">
                                <span className="font-semibold tracking-[0.06em] text-emerald-300 uppercase">
                                  CAP-84 Event Inspector
                                </span>
                                {ev.invoiceId && (
                                  <span className="border border-dashed border-white/30 bg-white/10 px-[8px] py-[2px] text-white">
                                    to_muxed_id = {ev.invoiceId}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-[8px]">
                                {ev.wAddress && (
                                  <>
                                    <CopyButton
                                      value={ev.wAddress}
                                      label="Copy W…"
                                      variant="dark"
                                    />
                                    <Link
                                      href={`/developers/w-compat?addr=${encodeURIComponent(ev.wAddress)}`}
                                      className="arche-mono app-focus inline-flex h-[26px] items-center gap-[4px] border border-arche-accent bg-arche-accent px-[10px] text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                                    >
                                      <span>Inspect in W-Compat</span>
                                      <ArrowUpRight className="h-3 w-3" />
                                    </Link>
                                  </>
                                )}
                                <CopyButton value={payloadJson} label="Copy JSON" variant="dark" />
                              </div>
                            </div>

                            {ev.wAddress && (
                              <div className="flex flex-wrap items-center justify-between gap-[10px] border-b border-dashed border-white/20 bg-white/[0.04] px-[16px] py-[10px] text-[11px]">
                                <span className="tracking-[0.04em] text-white/60 uppercase">
                                  Reconstructed CAP-84 W…
                                </span>
                                <code className="break-all text-emerald-300">{ev.wAddress}</code>
                              </div>
                            )}

                            <pre className="max-h-[360px] overflow-auto p-[16px] text-[12px] leading-[19px] text-white">
                              <code>{payloadJson}</code>
                            </pre>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
