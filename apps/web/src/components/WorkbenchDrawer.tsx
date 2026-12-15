"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Webhook,
  Wrench,
  X,
} from "lucide-react";
import {
  U64_MAX,
  decodeInvoiceAddress,
  encodeInvoiceAddress,
  validateStellarAddress,
} from "@muxflow/w-compat";
import { TESTNET_CONFIG, contractExplorerUrl, truncateAddress } from "@/lib/config";
import { CopyButton } from "./CopyButton";
import { YieldBadge } from "./YieldBadge";
import { Badge } from "@/components/app/ui/Badge";
import { Cross, Square } from "@/components/arche/primitives/Square";

export type WorkbenchTab = "overview" | "events" | "webhooks" | "inspector" | "cli";

export interface WorkbenchDrawerProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  activeTab: WorkbenchTab;
  onTabChange: (tab: WorkbenchTab) => void;
}

interface ReconcilerEvent {
  id: string;
  source: "live_rpc" | "verified_anchor";
  eventType: string;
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
  yieldAdapter: string;
  settlementPath: string;
}

interface ReconcilerPayload {
  treasuryContractId?: string;
  latestLedger?: number;
  liveEventsCount?: number;
  events?: ReconcilerEvent[];
}

interface WebhookDeliveryItem {
  id: string;
  invoiceId: string;
  event: string;
  idempotencyKey: string;
  deliveredAt: string;
  httpStatus: number;
  signatureHeader: string;
  signingSecretHint: string;
  verified: boolean;
  rawBody: string;
  payload: Record<string, unknown>;
}

interface WebhooksPayload {
  defaultSecret?: string;
  count?: number;
  deliveries?: WebhookDeliveryItem[];
}

const TABS: Array<{
  id: WorkbenchTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Overview", icon: Layers },
  { id: "events", label: "Events (CAP-84)", icon: Activity },
  { id: "webhooks", label: "Webhooks", icon: Webhook },
  { id: "inspector", label: "W… Inspector", icon: ShieldCheck },
  { id: "cli", label: "CLI Shell", icon: Terminal },
];

const CLI_SNIPPETS = [
  {
    title: "Run End-to-End CAP-84 Demo CLI",
    description: "Encodes W…, verifies Blend v2.1 routes, and runs live Testnet checks",
    command: "npx muxflow-demo",
  },
  {
    title: "Run @muxflow/w-compat SDK Test Suite",
    description: "Executes SEP-23 0xb0 StrKey, CRC16, CAP-84 parser & HMAC tests",
    command: "pnpm --filter @muxflow/w-compat test",
  },
  {
    title: "Query Live Treasury & Blend V2 Collateral",
    description: "Returns live Soroban contract balances and bXLM supply totals",
    command: "curl -s http://localhost:3000/api/treasury | jq .totals",
  },
  {
    title: "Poll Ultra-Compact ESP32 POS Status (~120 bytes)",
    description: "Hardware OLED/E-Ink polling payload for Invoice #1001",
    command: "curl -s http://localhost:3000/api/pos/status/1001 | jq .",
  },
  {
    title: "Stream Decoded CAP-84 to_muxed_id Events",
    description: "Fetches live Soroban getEvents feed with reconstructed W… addresses",
    command: "curl -s http://localhost:3000/api/reconciler | jq '.events[:3]'",
  },
];

export function WorkbenchDrawer({
  open,
  onToggle,
  onClose,
  activeTab,
  onTabChange,
}: WorkbenchDrawerProps) {
  const defaultSampleW = useMemo(
    () => encodeInvoiceAddress(TESTNET_CONFIG.contracts.muxflowTreasuryId, 1001n),
    [],
  );
  const maxU64SampleW = useMemo(
    () => encodeInvoiceAddress(TESTNET_CONFIG.contracts.muxflowTreasuryId, U64_MAX),
    [],
  );

  const [eventsData, setEventsData] = useState<ReconcilerPayload | null>(null);
  const [webhooksData, setWebhooksData] = useState<WebhooksPayload | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedWebhookId, setSelectedWebhookId] = useState<string | null>(null);
  const [inspectorInput, setInspectorInput] = useState(defaultSampleW);

  const fetchWorkbenchData = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const [recRes, whRes] = await Promise.all([
        fetch("/api/reconciler", { cache: "no-store" }).then((r) =>
          r.ok ? (r.json() as Promise<ReconcilerPayload>) : null,
        ),
        fetch("/api/webhooks", { cache: "no-store" }).then((r) =>
          r.ok ? (r.json() as Promise<WebhooksPayload>) : null,
        ),
      ]);
      if (recRes) {
        setEventsData(recRes);
        if (recRes.events && recRes.events.length > 0) {
          setSelectedEventId((prev) => prev ?? recRes.events?.[0]?.id ?? null);
        }
      }
      if (whRes) {
        setWebhooksData(whRes);
        if (whRes.deliveries && whRes.deliveries.length > 0) {
          setSelectedWebhookId((prev) => prev ?? whRes.deliveries?.[0]?.id ?? null);
        }
      }
    } catch {
      // Retain cached data silently
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    void fetchWorkbenchData();
  }, [fetchWorkbenchData]);

  useEffect(() => {
    if (open && (activeTab === "events" || activeTab === "webhooks" || activeTab === "overview")) {
      void fetchWorkbenchData();
    }
  }, [open, activeTab, fetchWorkbenchData]);

  const inspection = useMemo(() => {
    const trimmed = inspectorInput.trim();
    const report = validateStellarAddress(trimmed);
    let decoded: ReturnType<typeof decodeInvoiceAddress> | null = null;
    if (report.valid && report.kind === "muxed_contract") {
      try {
        decoded = decodeInvoiceAddress(trimmed);
      } catch {
        decoded = null;
      }
    }
    return { trimmed, report, decoded };
  }, [inspectorInput]);

  const events = eventsData?.events ?? [];
  const deliveries = webhooksData?.deliveries ?? [];
  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? events[0] ?? null;
  const selectedWebhook =
    deliveries.find((w) => w.id === selectedWebhookId) ?? deliveries[0] ?? null;

  return (
    <div
      data-workbench-drawer="true"
      className="print-hide fixed right-0 bottom-0 left-0 z-40 border-t border-dashed border-arche-line bg-arche-bg/95 backdrop-blur-[6px] lg:left-[244px]"
    >
      <div className="mx-auto w-full max-w-[1440px]">
        {/* Persistent Bottom Trigger Bar (h-10) */}
        <div className="flex h-[40px] items-center justify-between gap-[10px] px-[28px] phone:px-[14px]">
          <div className="flex min-w-0 items-center gap-[12px]">
            <button
              type="button"
              onClick={onToggle}
              className="arche-mono app-focus inline-flex cursor-pointer items-center gap-[7px] text-[12px] font-semibold text-black hover:text-arche-accent"
            >
              <Wrench className="h-3.5 w-3.5 text-arche-accent" />
              <span>WORKBENCH</span>
              <kbd className="hidden border border-dashed border-arche-line bg-white px-[5px] py-[1px] text-[10px] font-medium text-app-faint sm:inline-flex">
                ~
              </kbd>
            </button>

            <span aria-hidden className="h-[14px] w-px border-l border-dashed border-arche-line" />

            <span className="arche-mono app-num inline-flex items-center gap-[7px] truncate text-[11px] text-app-muted">
              <span className="app-live size-[6px] shrink-0 rounded-full bg-arche-accent" />
              <span className="hidden sm:inline">PROTOCOL 30 BELL</span>
              <span className="sm:hidden">P30</span>
              {eventsData?.latestLedger ? (
                <span className="hidden text-black/70 md:inline">
                  · LEDGER #{eventsData.latestLedger.toLocaleString()}
                </span>
              ) : null}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-[8px]">
            <button
              type="button"
              onClick={() => {
                onTabChange("events");
                if (!open) onToggle();
              }}
              className="arche-mono app-num app-focus inline-flex h-[26px] cursor-pointer items-center gap-[6px] border border-dashed border-arche-line bg-white px-[8px] text-[11px] text-black/80 hover:border-arche-accent hover:text-arche-accent"
            >
              <Activity className="h-3 w-3 text-arche-accent" />
              <span>{events.length} CAP-84</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTabChange("webhooks");
                if (!open) onToggle();
              }}
              className="arche-mono app-num app-focus hidden h-[26px] cursor-pointer items-center gap-[6px] border border-dashed border-arche-line bg-white px-[8px] text-[11px] text-black/80 hover:border-arche-accent hover:text-arche-accent sm:inline-flex"
            >
              <Webhook className="h-3 w-3 text-arche-accent" />
              <span>{deliveries.length} WEBHOOKS</span>
            </button>

            <button
              type="button"
              onClick={onToggle}
              className="arche-mono app-focus inline-flex h-[26px] cursor-pointer items-center gap-[5px] border border-dashed border-arche-line bg-arche-bg px-[8px] text-[11px] font-medium text-black hover:border-arche-accent hover:text-arche-accent"
              aria-expanded={open}
              aria-label={open ? "Collapse Workbench drawer" : "Expand Workbench drawer"}
            >
              <span className="hidden sm:inline">{open ? "COLLAPSE" : "INSPECT"}</span>
              {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Expandable 360px Blueprint Drawer */}
        {open && (
          <div className="flex h-[360px] flex-col border-t border-dashed border-arche-line bg-arche-bg">
            {/* Tab Strip */}
            <div className="flex items-center justify-between gap-[12px] border-b border-dashed border-arche-line px-[30px] phone:px-[15px]">
              <div className="flex items-center gap-[4px] overflow-x-auto">
                {TABS.map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onTabChange(id)}
                      className={`arche-mono inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-[7px] border-b-2 px-[10px] text-[12px] font-medium whitespace-nowrap transition-colors ${
                        active
                          ? "border-arche-accent text-arche-accent"
                          : "border-transparent text-black/60 hover:text-black"
                      }`}
                    >
                      <Cross className={active ? "" : "opacity-0"} />
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-[8px] py-[4px]">
                {(activeTab === "events" || activeTab === "webhooks" || activeTab === "overview") && (
                  <button
                    type="button"
                    onClick={() => void fetchWorkbenchData()}
                    disabled={loadingFeed}
                    className="arche-mono inline-flex h-[26px] cursor-pointer items-center gap-[6px] border border-dashed border-arche-line bg-white px-[8px] text-[11px] font-medium text-black hover:border-arche-accent hover:text-arche-accent disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingFeed ? "animate-spin" : ""}`} />
                    <span className="hidden sm:inline">REFRESH</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center border border-dashed border-arche-line bg-white text-black/70 hover:border-arche-accent hover:text-arche-accent"
                  aria-label="Close Workbench"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-[30px] py-[16px] phone:px-[15px]">
              {/* TAB 1: OVERVIEW */}
              {activeTab === "overview" && (
                <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-3">
                  <div className="relative bg-white p-[16px]">
                    <Square className="pointer-events-none" />
                    <div className="flex items-center justify-between gap-[8px]">
                      <span className="arche-mono text-[11px] font-semibold tracking-[0.04em] text-app-faint uppercase">
                        Single Treasury Contract (C…)
                      </span>
                      <Badge tone="accent">0 RENT W…</Badge>
                    </div>
                    <p className="arche-mono mt-[10px] break-all text-[12px] text-black">
                      {TESTNET_CONFIG.contracts.muxflowTreasuryId}
                    </p>
                    <div className="mt-[12px] flex flex-wrap items-center gap-[8px]">
                      <CopyButton value={TESTNET_CONFIG.contracts.muxflowTreasuryId} label="COPY C…" />
                      <a
                        href={contractExplorerUrl(TESTNET_CONFIG.contracts.muxflowTreasuryId)}
                        target="_blank"
                        rel="noreferrer"
                        className="arche-mono app-link inline-flex items-center gap-[4px] text-[11px] text-black"
                      >
                        Stellar Expert
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="relative bg-white p-[16px]">
                    <Square className="pointer-events-none" />
                    <div className="flex items-center justify-between gap-[8px]">
                      <span className="arche-mono text-[11px] font-semibold tracking-[0.04em] text-app-faint uppercase">
                        Yield Adapters
                      </span>
                      <YieldBadge adapter="blend_v2_live" compact />
                    </div>
                    <div className="arche-mono mt-[10px] space-y-[8px] text-[12px]">
                      <div className="flex items-center justify-between gap-[8px]">
                        <span className="text-app-muted">Blend V2 Pool</span>
                        <a
                          href={contractExplorerUrl(TESTNET_CONFIG.contracts.blendPoolId)}
                          target="_blank"
                          rel="noreferrer"
                          className="app-link text-arche-accent"
                        >
                          {truncateAddress(TESTNET_CONFIG.contracts.blendPoolId, 6, 5)} ↗
                        </a>
                      </div>
                      <div className="flex items-center justify-between gap-[8px]">
                        <span className="text-app-muted">MockYieldVault</span>
                        <a
                          href={contractExplorerUrl(TESTNET_CONFIG.contracts.mockYieldVaultId)}
                          target="_blank"
                          rel="noreferrer"
                          className="app-link text-app-expired-ink"
                        >
                          {truncateAddress(TESTNET_CONFIG.contracts.mockYieldVaultId, 6, 5)} ↗
                        </a>
                      </div>
                    </div>
                    <div className="mt-[10px]">
                      <YieldBadge adapter="mock_vault_fallback" />
                    </div>
                  </div>

                  <div className="relative flex flex-col justify-between bg-white p-[16px]">
                    <Square className="pointer-events-none" />
                    <div>
                      <span className="arche-mono text-[11px] font-semibold tracking-[0.04em] text-app-faint uppercase">
                        Live Indexer Telemetry
                      </span>
                      <div className="mt-[10px] grid grid-cols-2 gap-[10px]">
                        <div className="border border-dashed border-arche-line bg-arche-bg px-[10px] py-[8px]">
                          <div className="arche-mono text-[10px] text-app-faint uppercase">CAP-84 Events</div>
                          <div className="arche-mono app-num mt-[2px] text-[20px] font-semibold text-black">
                            {events.length}
                          </div>
                        </div>
                        <div className="border border-dashed border-arche-line bg-arche-bg px-[10px] py-[8px]">
                          <div className="arche-mono text-[10px] text-app-faint uppercase">ERP Webhooks</div>
                          <div className="arche-mono app-num mt-[2px] text-[20px] font-semibold text-arche-accent">
                            {deliveries.length}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="arche-mono mt-[12px] flex flex-wrap gap-[12px] text-[12px]">
                      <Link href="/dashboard" onClick={onClose} className="app-link text-black">
                        Dashboard
                      </Link>
                      <Link href="/developers/docs" onClick={onClose} className="app-link text-arche-accent">
                        API Docs
                      </Link>
                      <Link href="/developers/contracts" onClick={onClose} className="app-link text-black">
                        Contracts
                      </Link>
                      <Link href="/developers/events" onClick={onClose} className="app-link text-black">
                        Full Indexer
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: EVENTS (CAP-84) */}
              {activeTab === "events" && (
                <div className="grid h-full grid-cols-1 gap-[14px] lg:grid-cols-12">
                  <div className="max-h-[268px] space-y-[6px] overflow-y-auto pr-[4px] lg:col-span-7">
                    {events.length === 0 ? (
                      <div className="arche-mono border border-dashed border-arche-line bg-app-wash p-[24px] text-center text-[12px] text-app-muted">
                        No CAP-84 events loaded yet.
                      </div>
                    ) : (
                      events.map((ev) => {
                        const active = selectedEvent?.id === ev.id;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setSelectedEventId(ev.id)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-[10px] border px-[12px] py-[9px] text-left transition-colors ${
                              active
                                ? "border-arche-accent bg-app-wash"
                                : "border-dashed border-arche-line bg-white hover:border-arche-accent"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-[8px]">
                                <span className="arche-mono bg-[#111111] px-[6px] py-[2px] text-[10px] font-medium text-white uppercase">
                                  {ev.eventType}
                                </span>
                                {ev.invoiceId && (
                                  <span className="arche-mono app-num text-[12px] font-semibold text-black">
                                    to_muxed_id={ev.invoiceId}
                                  </span>
                                )}
                              </div>
                              <p className="arche-mono mt-[3px] truncate text-[11px] text-app-muted">
                                {ev.settlementPath}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-[8px]">
                              <span className="arche-mono app-num text-[12px] font-semibold text-black">
                                {Number(ev.amountFormatted).toLocaleString(undefined, {
                                  maximumFractionDigits: 2,
                                })}{" "}
                                {ev.assetCode}
                              </span>
                              <YieldBadge adapter={ev.yieldAdapter} compact />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="arche-code flex max-h-[268px] flex-col justify-between overflow-y-auto p-[14px] lg:col-span-5">
                    {selectedEvent ? (
                      <>
                        <div className="flex items-center justify-between gap-[8px] border-b border-dashed border-white/20 pb-[8px]">
                          <span className="arche-mono text-[11px] font-semibold text-white uppercase">
                            CAP-84 Event Payload
                          </span>
                          <div className="flex items-center gap-[8px]">
                            <a
                              href={selectedEvent.explorerUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="arche-mono inline-flex h-[26px] items-center gap-[4px] border border-dashed border-white/30 px-[8px] text-[11px] text-white/85 hover:border-white hover:text-white"
                            >
                              TX
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                            <CopyButton
                              variant="dark"
                              value={JSON.stringify(selectedEvent, null, 2)}
                              label="JSON"
                            />
                          </div>
                        </div>
                        <pre className="arche-mono mt-[10px] overflow-x-auto text-[11px] leading-[18px] text-white/85">
                          {JSON.stringify(
                            {
                              eventType: selectedEvent.eventType,
                              source: selectedEvent.source,
                              to_muxed_id: selectedEvent.invoiceId,
                              reconstructed_w: selectedEvent.wAddress,
                              asset: selectedEvent.assetCode,
                              amount: selectedEvent.amountFormatted,
                              yieldAdapter: selectedEvent.yieldAdapter,
                              ledger: selectedEvent.ledger,
                              txHash: selectedEvent.txHash,
                            },
                            null,
                            2,
                          )}
                        </pre>
                      </>
                    ) : (
                      <p className="arche-mono text-[12px] text-white/60">
                        Select an event to inspect raw JSON.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: WEBHOOKS */}
              {activeTab === "webhooks" && (
                <div className="grid h-full grid-cols-1 gap-[14px] lg:grid-cols-12">
                  <div className="max-h-[268px] space-y-[6px] overflow-y-auto pr-[4px] lg:col-span-6">
                    {deliveries.length === 0 ? (
                      <div className="arche-mono border border-dashed border-arche-line bg-app-wash p-[24px] text-center text-[12px] text-app-muted">
                        No ERP webhook deliveries recorded yet.
                      </div>
                    ) : (
                      deliveries.map((wh) => {
                        const active = selectedWebhook?.id === wh.id;
                        return (
                          <button
                            key={wh.id}
                            type="button"
                            onClick={() => setSelectedWebhookId(wh.id)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-[10px] border px-[12px] py-[9px] text-left transition-colors ${
                              active
                                ? "border-arche-accent bg-app-wash"
                                : "border-dashed border-arche-line bg-white hover:border-arche-accent"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-[8px]">
                                <Badge tone="emerald">{wh.httpStatus} OK</Badge>
                                <span className="arche-mono truncate text-[12px] font-semibold text-black">
                                  {wh.event}
                                </span>
                              </div>
                              <p className="arche-mono mt-[3px] truncate text-[11px] text-app-muted">
                                Inv #{wh.invoiceId} · {wh.idempotencyKey}
                              </p>
                            </div>
                            {wh.verified && <Badge tone="accent">HMAC</Badge>}
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="arche-code max-h-[268px] overflow-y-auto p-[14px] lg:col-span-6">
                    {selectedWebhook ? (
                      <>
                        <div className="flex items-center justify-between gap-[8px] border-b border-dashed border-white/20 pb-[8px]">
                          <span className="arche-mono text-[11px] font-semibold text-white uppercase">
                            X-MuxFlow-Signature (HMAC-SHA256)
                          </span>
                          <CopyButton
                            variant="dark"
                            value={selectedWebhook.signatureHeader}
                            label="COPY SIG"
                          />
                        </div>
                        <p className="arche-mono mt-[10px] break-all border border-dashed border-white/20 bg-white/5 px-[8px] py-[6px] text-[10px] text-emerald-300">
                          {selectedWebhook.signatureHeader}
                        </p>
                        <pre className="arche-mono mt-[10px] overflow-x-auto text-[11px] leading-[18px] text-white/85">
                          {JSON.stringify(selectedWebhook.payload, null, 2)}
                        </pre>
                      </>
                    ) : (
                      <p className="arche-mono text-[12px] text-white/60">
                        Select a webhook delivery to inspect.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: W... INSPECTOR */}
              {activeTab === "inspector" && (
                <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-12">
                  <div className="space-y-[10px] lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-[8px]">
                      <label htmlFor="wb-w-inspector" className="arche-mono text-[12px] font-semibold text-black">
                        LIVE @muxflow/w-compat STRKEY INSPECTOR
                      </label>
                      <div className="flex flex-wrap gap-[6px]">
                        <button
                          type="button"
                          onClick={() => setInspectorInput(defaultSampleW)}
                          className="arche-mono cursor-pointer border border-dashed border-arche-line bg-white px-[8px] py-[3px] text-[11px] text-black hover:border-arche-accent hover:text-arche-accent"
                        >
                          Inv #1001 W…
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectorInput(maxU64SampleW)}
                          className="arche-mono cursor-pointer border border-dashed border-arche-line bg-white px-[8px] py-[3px] text-[11px] text-black hover:border-arche-accent hover:text-arche-accent"
                        >
                          u64::MAX W…
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectorInput(TESTNET_CONFIG.contracts.muxflowTreasuryId)}
                          className="arche-mono cursor-pointer border border-dashed border-arche-line bg-white px-[8px] py-[3px] text-[11px] text-black hover:border-arche-accent hover:text-arche-accent"
                        >
                          Treasury C…
                        </button>
                      </div>
                    </div>
                    <input
                      id="wb-w-inspector"
                      type="text"
                      value={inspectorInput}
                      onChange={(e) => setInspectorInput(e.target.value)}
                      placeholder="Paste W…, C…, M…, or G… Stellar address…"
                      className="wl-field w-full px-[12px] py-[10px] text-[12px]"
                    />
                    <div className="flex flex-wrap items-center gap-[8px] pt-[4px]">
                      <Badge tone={inspection.report.valid ? "live" : "alert"}>
                        {inspection.report.valid ? "VALID STRKEY" : "INVALID"}
                      </Badge>
                      <Badge tone="neutral">kind={inspection.report.kind}</Badge>
                      {inspection.report.versionByte !== undefined && (
                        <Badge tone="accent">
                          version=0x{inspection.report.versionByte.toString(16).padStart(2, "0")}
                        </Badge>
                      )}
                      <Link
                        href={`/developers/w-compat?addr=${encodeURIComponent(inspection.trimmed)}`}
                        onClick={onClose}
                        className="arche-mono app-link ml-auto text-[12px] text-arche-accent"
                      >
                        Open Full W-Compat Lab →
                      </Link>
                    </div>
                  </div>

                  <div className="relative space-y-[10px] bg-white p-[16px] lg:col-span-5">
                    <Square className="pointer-events-none" />
                    {inspection.decoded ? (
                      <>
                        <div className="arche-mono flex items-center justify-between text-[12px]">
                          <span className="text-app-muted">Decoded to_muxed_id</span>
                          <span className="app-num font-semibold text-arche-accent">
                            {inspection.decoded.invoiceId.toString()}
                          </span>
                        </div>
                        <div className="space-y-[6px]">
                          <span className="arche-mono text-[11px] text-app-muted">Base Contract (C…)</span>
                          <div className="flex items-center justify-between gap-[8px] border border-dashed border-arche-line bg-arche-bg px-[8px] py-[6px]">
                            <span className="arche-mono truncate text-[11px] text-black">
                              {inspection.decoded.contractId}
                            </span>
                            <CopyButton value={inspection.decoded.contractId} />
                          </div>
                        </div>
                        <div className="arche-mono flex items-center justify-between pt-[2px] text-[12px]">
                          <span className="text-app-muted">CRC16-XModem</span>
                          <Badge tone="emerald">VERIFIED</Badge>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-[6px]">
                        <p className="arche-mono text-[12px] font-semibold text-black">
                          {inspection.report.valid
                            ? `Valid ${inspection.report.kind.replace("_", " ")} StrKey`
                            : inspection.report.error ?? "Enter a valid Stellar StrKey address"}
                        </p>
                        <p className="arche-mono text-[11px] leading-[17px] text-app-muted">
                          CAP-84 muxed contracts start with W (69 chars, SEP-23 version byte 0xb0) and
                          embed a 64-bit invoice ID directly inside the address.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: CLI SHELL */}
              {activeTab === "cli" && (
                <div className="grid grid-cols-1 gap-[12px] md:grid-cols-2">
                  {CLI_SNIPPETS.map((snippet) => (
                    <div
                      key={snippet.title}
                      className="arche-code flex flex-col justify-between gap-[8px] p-[14px]"
                    >
                      <div className="flex items-start justify-between gap-[10px]">
                        <div>
                          <p className="arche-mono text-[12px] font-semibold text-white">{snippet.title}</p>
                          <p className="arche-mono mt-[2px] text-[11px] text-white/60">
                            {snippet.description}
                          </p>
                        </div>
                        <CopyButton variant="dark" value={snippet.command} label="COPY" />
                      </div>
                      <pre className="arche-mono overflow-x-auto border border-dashed border-white/15 bg-black/50 px-[10px] py-[6px] text-[11px] text-emerald-300">
                        $ {snippet.command}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
