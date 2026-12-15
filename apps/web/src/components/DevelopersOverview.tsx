"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Cpu,
  KeyRound,
  Layers,
  ShieldCheck,
  Terminal,
  Webhook,
} from "lucide-react";
import { TESTNET_CONFIG, truncateAddress } from "@/lib/config";
import {
  ActionButton,
  AddressLink,
  Badge,
  PageHead,
  Panel,
  Stat,
} from "@/components/app/ui";
import { Button } from "@/components/arche/primitives/Button";
import { Cross, Square } from "@/components/arche/primitives/Square";
import { CopyButton } from "./CopyButton";

interface ProbeTelemetry {
  probedAt: string;
  rpcUrl: string;
  rpc: {
    supportsWStrkey: boolean;
    supportsWSimulation: boolean;
    latencyMs: number;
    recommendedMode: string;
  };
  sdk: {
    supportsWStrkey: boolean;
    latencyMs: number;
  };
}

interface ReconcilerTelemetry {
  latestLedger: number;
  startLedger: number;
  liveEventsCount: number;
  events: Array<{ id: string; source: string; eventType: string }>;
}

interface WebhooksTelemetry {
  count: number;
  deliveries: Array<{ id: string; httpStatus: number; verified: boolean }>;
}

interface TreasuryTelemetry {
  network: {
    latestLedger: number;
    protocolVersion: number;
  };
  summary: {
    invoiceCount: number;
  };
  totals: {
    liveBlendAssetsCount: number;
    mockVaultAssetsCount: number;
  };
}

const TREASURY_ID = TESTNET_CONFIG.contracts.muxflowTreasuryId;

const QUICKSTART_STEPS = [
  {
    step: "01",
    title: "Install the CAP-84 toolkit",
    subtitle: "Zero-dependency StrKey encoder, SAC event parser, and HMAC-SHA256 verifier.",
    lang: "bash",
    code: "npm install @muxflow/w-compat",
  },
  {
    step: "02",
    title: "Mint deterministic W… addresses (0 stroops rent)",
    subtitle: "Map any 64-bit invoice ID to your single deployed MuxFlowTreasury C… contract.",
    lang: "typescript",
    code: `import { encodeInvoiceAddress } from "@muxflow/w-compat";

const treasuryId = "${TREASURY_ID}";
const wAddress = encodeInvoiceAddress(treasuryId, 1042n);
// => 69-char SEP-23 0xb0 W... address (0 stroops deployment rent)`,
  },
  {
    step: "03",
    title: "Run the live Stellar Testnet end-to-end demo",
    subtitle: "Generates a W… invoice, executes Protocol 30 settlement, and verifies the webhook.",
    lang: "bash",
    code: "npx muxflow-demo",
  },
] as const;

const PERSONA_CARDS = [
  {
    eyebrow: "01 / FINTECH, EXCHANGE & GATEWAY",
    title: "1 C… Contract → ∞ W… Addresses",
    description:
      "Eliminate per-customer smart-contract factory sprawl and brittle memo parsing. Mint up to 2⁶⁴ deterministic W… addresses pointing to one audited MuxFlowTreasury contract with Blend v2.1 auto-yield.",
    metric: "0 STROOPS / ADDRESS",
    href: "/developers/contracts",
    cta: "Open Contracts & Batch Simulator",
    icon: Layers,
  },
  {
    eyebrow: "02 / WALLET & DAPP ENGINEERS",
    title: "@muxflow/w-compat Testing Lab",
    description:
      "Decode SEP-23 version bytes (0xb0 / 0x10 / 0x60 / 0x30), validate CRC16-XModem checksums, probe live Protocol 30 Soroban RPC endpoints, and auto-route Path A vs Path B via WALLET_COMPAT_MATRIX.",
    metric: "SEP-23 0xB0 + CRC16",
    href: "/developers/w-compat",
    cta: "Launch W-Compat Lab",
    icon: ShieldCheck,
  },
  {
    eyebrow: "03 / BACKEND & ERP ENGINEERS",
    title: "Zero-Indexer Signed Webhooks",
    description:
      "Consume live CAP-84 to_muxed_id reconciliation events and double-entry HMAC-SHA256 webhooks formatted for Jurnal Mekari, Xero, and QuickBooks Online without building a custom Soroban indexer.",
    metric: "HMAC-SHA256 · SAFE EQ",
    href: "/developers/webhooks",
    cta: "Inspect Webhooks & ERP Payloads",
    icon: Webhook,
  },
] as const;

const TOOL_LINKS = [
  {
    index: "01",
    title: "Contracts & Keys",
    description: "Single treasury C… registry, 5 Testnet SAC IDs, webhook secret, and batch W… simulator.",
    href: "/developers/contracts",
    icon: KeyRound,
    badge: "REGISTRY",
  },
  {
    index: "02",
    title: "Webhooks",
    description: "ERP endpoints, live delivery logs, signature verification, and 1-byte tamper testing.",
    href: "/developers/webhooks",
    icon: Webhook,
    badge: "HMAC-SHA256",
  },
  {
    index: "03",
    title: "Events & Indexer",
    description: "Live Soroban RPC getEvents stream with decoded CAP-84 to_muxed_id JSON inspector.",
    href: "/developers/events",
    icon: Activity,
    badge: "CAP-84 RPC",
  },
  {
    index: "04",
    title: "W-Compat Lab",
    description: "Interactive StrKey validator, C… + u64 → W… encoder, RPC probe, and wallet matrix.",
    href: "/developers/w-compat",
    icon: Cpu,
    badge: "0xB0 LAB",
  },
  {
    index: "05",
    title: "Interactive API Docs",
    description: "3-column blueprint reference for REST APIs, SDK, Soroban ABI, and ESP32 C++.",
    href: "/developers/docs",
    icon: BookOpen,
    badge: "LIVE TRY IT",
  },
] as const;

export function DevelopersOverview() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [probe, setProbe] = useState<ProbeTelemetry | null>(null);
  const [reconciler, setReconciler] = useState<ReconcilerTelemetry | null>(null);
  const [webhooks, setWebhooks] = useState<WebhooksTelemetry | null>(null);
  const [treasury, setTreasury] = useState<TreasuryTelemetry | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const loadTelemetry = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [probeRes, recRes, whRes, trRes] = await Promise.allSettled([
        fetch("/api/compat/probe", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/reconciler", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/webhooks", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/treasury", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      ]);

      if (probeRes.status === "fulfilled" && probeRes.value) {
        setProbe(probeRes.value as ProbeTelemetry);
      }
      if (recRes.status === "fulfilled" && recRes.value) {
        setReconciler(recRes.value as ReconcilerTelemetry);
      }
      if (whRes.status === "fulfilled" && whRes.value) {
        setWebhooks(whRes.value as WebhooksTelemetry);
      }
      if (trRes.status === "fulfilled" && trRes.value) {
        setTreasury(trRes.value as TreasuryTelemetry);
      }
      setLastUpdated(new Date().toLocaleTimeString());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadTelemetry(false);
  }, [loadTelemetry]);

  const webhookDeliveries = webhooks?.deliveries ?? [];
  const webhookOkCount = webhookDeliveries.filter((d) => d.httpStatus === 200 && d.verified).length;
  const webhookRatePct =
    webhookDeliveries.length > 0
      ? Math.round((webhookOkCount / webhookDeliveries.length) * 100)
      : 100;

  const totalIndexedEvents = reconciler?.events?.length ?? 0;
  const liveRpcEvents = reconciler?.liveEventsCount ?? 0;
  const rpcHealthy = Boolean(probe?.rpc?.supportsWStrkey && probe?.rpc?.supportsWSimulation);
  const latestLedger = treasury?.network?.latestLedger || reconciler?.latestLedger || 0;

  return (
    <div className="flex flex-col gap-[28px]">
      <PageHead
        eyebrow='DEVELOPERS · STELLAR PROTOCOL 30 "BELL" (CAP-84)'
        title="Developers Overview"
        description="Core SDK, single-contract CAP-84 muxed treasury infrastructure, real-time Soroban RPC indexing, and signed ERP webhooks for Stellar Testnet."
        aside={
          <>
            <ActionButton
              tone="secondary"
              size="small"
              label={refreshing ? "Refreshing…" : "Refresh Telemetry"}
              hoverLabel={refreshing ? "Syncing…" : "Sync Live RPC"}
              onClick={() => void loadTelemetry(true)}
              disabled={refreshing}
            />
            <Button
              variant="primarySmall"
              label="Explore API Docs"
              hoverLabel="Open Reference"
              href="/developers/docs"
            />
          </>
        }
      />

      {/* Live Telemetry Panel Row */}
      <section aria-label="Live Testnet telemetry" className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
        <Panel
          eyebrow="01 / PROTOCOL 30 RPC"
          aside={
            <Badge tone={loading ? "neutral" : rpcHealthy ? "live" : "expired"}>
              {loading ? "PROBING…" : rpcHealthy ? "CAP-84 READY" : "DEGRADED"}
            </Badge>
          }
        >
          <Stat
            label="Soroban RPC Latency"
            value={probe ? `${probe.rpc.latencyMs}` : "—"}
            unit={`ms · v${treasury?.network?.protocolVersion ?? 30} Bell`}
            tone={rpcHealthy ? "accent" : "default"}
            sub={
              latestLedger > 0
                ? `Latest ledger #${latestLedger.toLocaleString()}`
                : "soroban-testnet.stellar.org"
            }
          />
        </Panel>

        <Panel
          eyebrow="02 / CAP-84 EVENTS"
          aside={<Badge tone="live">{liveRpcEvents} LIVE RPC</Badge>}
        >
          <Stat
            label="Indexed Events"
            value={loading && !reconciler ? "—" : totalIndexedEvents}
            unit="records"
            sub={
              <>
                SAC <code className="text-black">to_muxed_id</code> + reconcile stream
              </>
            }
          />
        </Panel>

        <Panel
          eyebrow="03 / ERP WEBHOOKS"
          aside={<Badge tone="emerald">200 OK</Badge>}
        >
          <Stat
            label="HMAC Delivery Rate"
            value={`${webhookRatePct}%`}
            unit="HMAC-SHA256"
            tone="emerald"
            sub={
              webhooks
                ? `${webhooks.count} signed ERP deliveries verified`
                : "Loading deliveries…"
            }
          />
        </Panel>

        <Panel
          eyebrow="04 / SINGLE TREASURY"
          aside={<Badge tone="solid">1 C… → ∞ W…</Badge>}
        >
          <div className="flex flex-col gap-[12px]">
            <Stat
              label="MuxFlowTreasury"
              value={truncateAddress(TREASURY_ID, 4, 4)}
              sub={
                treasury
                  ? `${treasury.summary.invoiceCount} on-chain invoices · ${treasury.totals.liveBlendAssetsCount} Blend V2 / ${treasury.totals.mockVaultAssetsCount} MockVault`
                  : "MuxFlowTreasury · Stellar Testnet"
              }
            />
            <div className="flex flex-wrap items-center gap-[10px] border-t border-dashed border-arche-line pt-[10px]">
              <CopyButton value={TREASURY_ID} label="Copy C…" />
              <AddressLink address={TREASURY_ID} kind="contract" className="text-[11px]">
                Stellar Expert
              </AddressLink>
            </div>
          </div>
        </Panel>
      </section>

      {/* 3 Developer Persona Panels */}
      <section className="flex flex-col gap-[16px]">
        <div className="flex flex-wrap items-end justify-between gap-[12px]">
          <div>
            <div className="arche-mono text-[11px] font-medium tracking-[0.08em] text-arche-accent uppercase">
              ENGINEERING WORKFLOWS
            </div>
            <h2 className="mt-[4px] font-serif text-[34px] leading-[36px] tracking-[-0.5px] text-black phone:text-[28px]">
              Built for Three Stellar Engineering Workflows
            </h2>
          </div>
          {lastUpdated && (
            <Badge tone="neutral">SYNCED {lastUpdated}</Badge>
          )}
        </div>

        <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-3">
          {PERSONA_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Panel
                key={card.title}
                eyebrow={card.eyebrow}
                title={card.title}
                aside={<Badge tone="accent">{card.metric}</Badge>}
              >
                <div className="flex flex-1 flex-col justify-between gap-[20px]">
                  <p className="arche-mono text-[13px] leading-[21px] text-app-muted">
                    {card.description}
                  </p>
                  <div className="flex items-center justify-between border-t border-dashed border-arche-line pt-[14px]">
                    <Icon className="h-4 w-4 text-arche-accent" />
                    <Link
                      href={card.href}
                      className="arche-mono app-link inline-flex items-center gap-[6px] text-[12px] font-semibold text-black"
                    >
                      <span>{card.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      </section>

      {/* 3-Step Integration Quickstart */}
      <Panel
        eyebrow="INTEGRATION QUICKSTART · < 60 SECONDS"
        title="3-Step CAP-84 Quickstart"
        description="Go from zero to deterministic CAP-84 W… invoicing and live Blend v2.1 auto-yield using @muxflow/w-compat."
        aside={
          <Link
            href="/developers/docs"
            className="arche-mono app-link inline-flex items-center gap-[6px] text-[12px] font-semibold text-black"
          >
            <Terminal className="h-3.5 w-3.5 text-arche-accent" />
            <span>Full SDK &amp; API Reference</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        <div className="divide-y divide-dashed divide-arche-line">
          {QUICKSTART_STEPS.map((item) => (
            <div
              key={item.step}
              className="grid grid-cols-1 gap-[16px] py-[18px] first:pt-0 last:pb-0 lg:grid-cols-12 lg:items-center"
            >
              <div className="space-y-[6px] lg:col-span-5">
                <div className="flex items-center gap-[10px]">
                  <Badge tone="solid">{item.step}</Badge>
                  <h3 className="font-serif text-[24px] leading-[26px] text-black">
                    {item.title}
                  </h3>
                </div>
                <p className="arche-mono text-[12px] leading-[19px] text-app-muted">
                  {item.subtitle}
                </p>
              </div>
              <div className="lg:col-span-7">
                <div className="arche-code arche-mono bg-[#111111] text-white">
                  <div className="flex items-center justify-between border-b border-dashed border-white/20 px-[14px] py-[8px]">
                    <span className="text-[11px] tracking-[0.06em] text-white/55 uppercase">
                      {item.lang}
                    </span>
                    <CopyButton value={item.code} label="Copy" variant="dark" />
                  </div>
                  <pre className="overflow-x-auto p-[14px] text-[12px] leading-[20px] text-white">
                    <code>{item.code}</code>
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Blueprint Tool Grid */}
      <Panel
        eyebrow="WORKBENCH MODULES · LIVE STELLAR TESTNET"
        title="Developer Tools & Reference"
        aside={<Badge tone="live">ALL ENDPOINTS WIRED LIVE</Badge>}
      >
        <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-2 lg:grid-cols-5">
          {TOOL_LINKS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="arche-hover group relative flex flex-col justify-between gap-[16px] bg-arche-bg p-[16px] transition-colors hover:bg-app-wash"
              >
                <Square className="pointer-events-none" />
                <div className="relative space-y-[10px]">
                  <div className="flex items-center justify-between gap-[8px]">
                    <span className="arche-mono inline-flex items-center gap-[6px] text-[11px] font-semibold text-arche-accent">
                      <Cross />
                      {tool.index}
                    </span>
                    <Badge tone="neutral">{tool.badge}</Badge>
                  </div>
                  <div className="flex items-center gap-[8px]">
                    <Icon className="h-4 w-4 shrink-0 text-black transition-colors group-hover:text-arche-accent" />
                    <h3 className="font-serif text-[22px] leading-[24px] text-black transition-colors group-hover:text-arche-accent">
                      {tool.title}
                    </h3>
                  </div>
                  <p className="arche-mono text-[12px] leading-[18px] text-app-muted">
                    {tool.description}
                  </p>
                </div>
                <span className="arche-mono relative inline-flex items-center gap-[6px] border-t border-dashed border-arche-line pt-[10px] text-[11px] font-semibold text-black uppercase transition-colors group-hover:text-arche-accent">
                  <span>Open Module</span>
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
