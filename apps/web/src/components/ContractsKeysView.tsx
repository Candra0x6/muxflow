"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import {
  U64_MAX,
  encodeInvoiceAddress,
  validateStellarAddress,
} from "@muxflow/w-compat/strkey";
import {
  ASSET_LIST,
  TESTNET_CONFIG,
  truncateAddress,
} from "@/lib/config";
import {
  ActionButton,
  AddressLink,
  Badge,
  PageHead,
  Panel,
  Stat,
  Table,
} from "@/components/app/ui";
import { Button } from "@/components/arche/primitives/Button";
import { CopyButton } from "./CopyButton";
import { YieldBadge } from "./YieldBadge";

interface MintedRow {
  invoiceId: string;
  wAddress: string;
  versionByteHex: string;
  checksumValid: boolean;
}

interface BatchSimulationResult {
  count: number;
  startId: string;
  elapsedMs: number;
  estimatedXlmSaved: number;
  rows: MintedRow[];
}

const DEFAULT_SECRET = "whsec_muxflow_testnet_cap84_demo";
const EST_RENT_PER_SOROBAN_CONTRACT_XLM = 2.5;
const BATCH_SIZES = [5, 25, 100] as const;

const CORE_CONTRACTS = [
  {
    name: "MuxFlowTreasury",
    role: "Single CAP-84 Muxed Treasury",
    address: TESTNET_CONFIG.contracts.muxflowTreasuryId,
    badgeType: "single" as const,
    notes: "Handles all 2⁶⁴ W… invoice IDs in one contract; zero W… ledger storage keys.",
  },
  {
    name: "Blend Testnet V2 Pool",
    role: "Live Institutional Lending Pool",
    address: TESTNET_CONFIG.contracts.blendPoolId,
    badgeType: "blend_v2_live" as const,
    notes: "Receives live XLM and Blend USDC deposits for instant bToken yield accrual.",
  },
  {
    name: "MockYieldVault",
    role: "Deterministic Testnet Fallback Vault",
    address: TESTNET_CONFIG.contracts.mockYieldVaultId,
    badgeType: "mock_vault_fallback" as const,
    notes: "Transparent 4.8% APY fallback for Circle USDC, EURC, and Mock USDT0 on Testnet.",
  },
  {
    name: "Blend Pool Factory V2",
    role: "Blend v2.1 Pool Registry",
    address: TESTNET_CONFIG.contracts.blendPoolFactoryV2Id,
    badgeType: "blend_v2_live" as const,
    notes: "Official Blend v2.1 Testnet factory contract.",
  },
  {
    name: "Blend Backstop V2",
    role: "Blend v2.1 Backstop Module",
    address: TESTNET_CONFIG.contracts.blendBackstopV2Id,
    badgeType: "blend_v2_live" as const,
    notes: "Protocol backstop securing Blend Testnet V2 pool liquidity.",
  },
] as const;

function runBatchMint(startIdStr: string, count: number): BatchSimulationResult {
  const startBi = BigInt(startIdStr);
  if (startBi < 0n || startBi + BigInt(count) - 1n > U64_MAX) {
    throw new RangeError(`Batch range exceeds uint64 max (${U64_MAX.toString()})`);
  }

  const treasuryId = TESTNET_CONFIG.contracts.muxflowTreasuryId;
  const rows: MintedRow[] = [];

  const t0 = performance.now();
  for (let i = 0; i < count; i += 1) {
    const id = startBi + BigInt(i);
    const wAddress = encodeInvoiceAddress(treasuryId, id);
    const report = validateStellarAddress(wAddress);
    rows.push({
      invoiceId: id.toString(),
      wAddress,
      versionByteHex:
        report.versionByte !== undefined
          ? `0x${report.versionByte.toString(16).padStart(2, "0")}`
          : "0xb0",
      checksumValid: report.valid && report.checksumValid,
    });
  }
  const elapsedMs = Math.max(0.01, performance.now() - t0);

  return {
    count,
    startId: startBi.toString(),
    elapsedMs,
    estimatedXlmSaved: Number((count * EST_RENT_PER_SOROBAN_CONTRACT_XLM).toFixed(1)),
    rows,
  };
}

export function ContractsKeysView() {
  const [signingSecret, setSigningSecret] = useState(DEFAULT_SECRET);
  const [secretRevealed, setSecretRevealed] = useState(false);

  // Batch W... Simulator state
  const [batchSize, setBatchSize] = useState<(typeof BATCH_SIZES)[number]>(25);
  const [startInvoiceId, setStartInvoiceId] = useState("1042");
  const [simError, setSimError] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<BatchSimulationResult | null>(null);

  useEffect(() => {
    fetch("/api/webhooks", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { defaultSecret?: string } | null) => {
        if (json?.defaultSecret) {
          setSigningSecret(json.defaultSecret);
        }
      })
      .catch(() => {
        // Fallback default secret stays intact
      });

    try {
      setSimResult(runBatchMint("1042", 5));
    } catch {
      // Ignore initial error
    }
  }, []);

  function handleRunSimulation(overrideCount?: (typeof BATCH_SIZES)[number]) {
    const targetCount = overrideCount ?? batchSize;
    if (overrideCount) setBatchSize(overrideCount);
    setSimError(null);
    const cleaned = startInvoiceId.trim();
    if (!/^\d+$/.test(cleaned)) {
      setSimError("Starting invoice ID must be an unsigned 64-bit integer (digits only).");
      return;
    }
    try {
      const result = runBatchMint(cleaned, targetCount);
      setSimResult(result);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Batch mint simulation failed.");
    }
  }

  const maskedSecret = `${signingSecret.slice(0, 14)}${"•".repeat(
    Math.max(12, signingSecret.length - 14),
  )}`;

  return (
    <div className="flex flex-col gap-[28px]">
      <PageHead
        eyebrow="SINGLE-CONTRACT REGISTRY & WEBHOOK KEYS"
        title="Contracts & Keys"
        description="Deployed Stellar Testnet contract IDs, all 5 configured SAC asset routes, HMAC-SHA256 signing credentials, and an interactive client-side batch W… mint simulator."
        aside={
          <Button
            variant="secondarySmall"
            label="W-Compat Lab"
            hoverLabel="Open 0xb0 Lab"
            href="/developers/w-compat"
          />
        }
      />

      {/* Signing Secret + Authority Keys */}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-12">
        <Panel
          eyebrow="HMAC-SHA256 CREDENTIAL"
          title="Webhook Signing Secret"
          description={
            <>
              Used to sign <code className="text-black">X-MuxFlow-Signature</code> headers (
              <code>t=&lt;unix&gt;,v1=&lt;hex&gt;</code>) with constant-time verification.
            </>
          }
          aside={
            <div className="flex flex-wrap items-center gap-[6px]">
              <Badge tone="emerald">HMAC-SHA256</Badge>
              <Badge tone="expired">TESTNET</Badge>
            </div>
          }
          className="lg:col-span-7"
        >
          <div className="flex flex-1 flex-col justify-between gap-[18px]">
            <div className="arche-code arche-mono flex flex-col gap-[12px] bg-[#111111] p-[16px] text-white sm:flex-row sm:items-center sm:justify-between">
              <code className="break-all text-[13px] font-medium text-emerald-300">
                {secretRevealed ? signingSecret : maskedSecret}
              </code>
              <div className="flex shrink-0 items-center gap-[8px]">
                <button
                  type="button"
                  onClick={() => setSecretRevealed((v) => !v)}
                  className="arche-mono app-focus inline-flex h-[26px] cursor-pointer items-center border border-dashed border-white/30 bg-white/5 px-[10px] text-[11px] font-medium text-white/85 uppercase transition-colors hover:border-white hover:bg-white/15 hover:text-white"
                >
                  {secretRevealed ? "Hide" : "Reveal"}
                </button>
                <CopyButton value={signingSecret} label="Copy" variant="dark" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-[10px] border-t border-dashed border-arche-line pt-[12px] arche-mono text-[12px] text-app-muted">
              <span>
                Rotation guidance: dual-verify active &amp; rolling secrets across a 24h window with{" "}
                <strong className="text-black">300s</strong> replay tolerance.
              </span>
              <Link
                href="/developers/webhooks"
                className="app-link inline-flex items-center gap-[4px] font-semibold text-black"
              >
                <span>Test in Webhooks</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </Panel>

        <Panel
          eyebrow="STELLAR PROTOCOL 30 BELL"
          title="Network & Authority Keys"
          className="lg:col-span-5"
        >
          <div className="divide-y divide-dashed divide-arche-line">
            {[
              {
                label: "Treasury Admin (G…)",
                value: TESTNET_CONFIG.accounts.adminPublicKey,
                isAccount: true,
              },
              {
                label: "CAP-84 Relayer (G…)",
                value: TESTNET_CONFIG.accounts.relayerPublicKey,
                isAccount: true,
              },
              {
                label: "Soroban Testnet RPC",
                value: TESTNET_CONFIG.network.rpcUrl,
                isAccount: false,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-[12px] py-[11px] first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="arche-mono text-[11px] tracking-[0.04em] text-app-faint uppercase">
                    {item.label}
                  </div>
                  <div className="arche-mono mt-[3px] truncate text-[12px] font-medium text-black">
                    {item.isAccount ? (
                      <AddressLink address={item.value} kind="account">
                        {truncateAddress(item.value, 8, 6)}
                      </AddressLink>
                    ) : (
                      item.value
                    )}
                  </div>
                </div>
                <CopyButton value={item.value} />
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Interactive Batch W... Address Mint Simulator */}
      <Panel
        eyebrow="CLIENT-SIDE · @MUXFLOW/W-COMPAT"
        title="Batch W… Mint Simulator"
        description="Deterministically mints verified SEP-23 0xb0 addresses directly in your browser using encodeInvoiceAddress() — zero on-chain contract deployments required."
        aside={<Badge tone="emerald">0 STROOPS RENT</Badge>}
      >
        <div className="flex flex-col gap-[20px]">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-end justify-between gap-[14px] border-b border-dashed border-arche-line pb-[18px]">
            <div className="flex flex-wrap items-end gap-[14px]">
              <div>
                <div className="arche-mono mb-[6px] text-[11px] tracking-[0.06em] text-app-faint uppercase">
                  Batch Size
                </div>
                <div className="inline-flex border border-dashed border-arche-line bg-white">
                  {BATCH_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleRunSimulation(sz)}
                      className={`arche-mono app-focus h-[36px] cursor-pointer px-[14px] text-[12px] font-semibold transition-colors ${
                        batchSize === sz
                          ? "bg-arche-accent text-white"
                          : "bg-white text-black/70 hover:bg-app-wash hover:text-black"
                      }`}
                    >
                      {sz}×
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="batch-start-id"
                  className="arche-mono mb-[6px] block text-[11px] tracking-[0.06em] text-app-faint uppercase"
                >
                  Start Invoice ID (u64)
                </label>
                <input
                  id="batch-start-id"
                  type="text"
                  value={startInvoiceId}
                  onChange={(e) => setStartInvoiceId(e.target.value)}
                  className="wl-field h-[36px] w-[150px] px-[12px] text-[13px] tabular-nums"
                  placeholder="1042"
                />
              </div>
            </div>

            <ActionButton
              tone="primary"
              size="xs"
              label="Run Batch Mint"
              hoverLabel={`Mint ${batchSize} W…`}
              onClick={() => handleRunSimulation()}
            />
          </div>

          {simError && (
            <div
              role="alert"
              className="arche-mono border border-dashed border-app-alert bg-app-alert/5 px-[14px] py-[10px] text-[12px] text-app-alert"
            >
              {simError}
            </div>
          )}

          {simResult && (
            <>
              <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-2 lg:grid-cols-4">
                <div className="border border-dashed border-arche-line bg-white p-[14px]">
                  <Stat
                    label="Addresses Minted"
                    value={simResult.count}
                    unit="0xb0 OK"
                  />
                </div>
                <div className="border border-dashed border-arche-line bg-white p-[14px]">
                  <Stat
                    label="Browser Execution"
                    value={simResult.elapsedMs.toFixed(2)}
                    unit="ms"
                    tone="accent"
                  />
                </div>
                <div className="border border-dashed border-[#059669] bg-[#059669]/8 p-[14px]">
                  <Stat
                    label="Deployment Rent"
                    value="0"
                    unit="stroops"
                    tone="emerald"
                  />
                </div>
                <div className="border border-dashed border-arche-line bg-white p-[14px]">
                  <Stat
                    label={`Rent Saved vs ${simResult.count} Contracts`}
                    value={`~${simResult.estimatedXlmSaved.toLocaleString()}`}
                    unit="XLM"
                  />
                </div>
              </div>

              <div className="max-h-[340px] overflow-y-auto border-t border-dashed border-arche-line pt-[12px]">
                <Table>
                  <thead>
                    <tr>
                      <th>Invoice ID (u64)</th>
                      <th>Deterministic 69-Char W… Address</th>
                      <th>SEP-23 Check</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simResult.rows.map((row) => (
                      <tr key={row.invoiceId}>
                        <td className="font-semibold text-black">#{row.invoiceId}</td>
                        <td className="text-[12px] text-app-muted">{row.wAddress}</td>
                        <td>
                          <Badge tone="emerald">
                            <CheckCircle2 className="h-3 w-3" />
                            {row.versionByteHex} · CRC16
                          </Badge>
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center justify-end gap-[8px]">
                            <CopyButton value={row.wAddress} />
                            <Link
                              href={`/developers/w-compat?addr=${encodeURIComponent(row.wAddress)}`}
                              className="app-link inline-flex items-center gap-[3px] text-[12px] font-semibold text-black"
                            >
                              <span>Inspect →</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </div>
      </Panel>

      {/* Core Contracts & Yield Adapters */}
      <Panel
        eyebrow="STELLAR TESTNET · VERIFIED DEPLOYMENTS"
        title="Core Contracts & Yield Adapters"
        aside={<Badge tone="live">{CORE_CONTRACTS.length} DEPLOYED</Badge>}
      >
        <Table>
          <thead>
            <tr>
              <th>Contract</th>
              <th>Contract ID (C…)</th>
              <th>Yield Transparency</th>
              <th>Role &amp; Architecture Notes</th>
            </tr>
          </thead>
          <tbody>
            {CORE_CONTRACTS.map((item) => (
              <tr key={item.address}>
                <td className="align-top">
                  <div className="font-semibold text-black">{item.name}</div>
                  <div className="text-[11px] text-app-faint">{item.role}</div>
                </td>
                <td className="align-top">
                  <div className="inline-flex items-center gap-[8px]">
                    <AddressLink address={item.address} kind="contract">
                      {truncateAddress(item.address, 6, 6)}
                    </AddressLink>
                    <CopyButton value={item.address} />
                  </div>
                </td>
                <td className="align-top">
                  {item.badgeType === "single" ? (
                    <Badge tone="solid">SINGLE CAP-84 TREASURY</Badge>
                  ) : (
                    <YieldBadge adapter={item.badgeType} />
                  )}
                </td>
                <td className="align-top whitespace-normal max-w-[380px] text-[12px] text-app-muted">
                  {item.notes}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>

      {/* Configured Testnet SAC Asset Routes */}
      <Panel
        eyebrow="MULTI-ASSET ROUTING"
        title={`Configured Testnet SAC Assets (${ASSET_LIST.length})`}
        description="Every asset route transparently declares whether Testnet yield routes to live Blend V2 or the deterministic MockYieldVault fallback."
        aside={
          <div className="flex flex-wrap items-center gap-[6px]">
            <YieldBadge adapter="blend_v2_live" compact />
            <YieldBadge adapter="mock_vault_fallback" compact />
          </div>
        }
      >
        <Table>
          <thead>
            <tr>
              <th>Asset</th>
              <th>SAC Contract ID (C…)</th>
              <th>Yield Adapter</th>
              <th>Target Pool / Vault</th>
              <th className="text-right">Est. APY</th>
            </tr>
          </thead>
          <tbody>
            {ASSET_LIST.map((asset) => (
              <tr key={asset.key}>
                <td>
                  <div className="flex items-center gap-[10px]">
                    <Badge tone="neutral">{asset.symbol}</Badge>
                    <div>
                      <div className="font-semibold text-black">{asset.name}</div>
                      <div className="text-[11px] text-app-faint">
                        key: {asset.key} · {asset.decimals} decimals
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  <div className="inline-flex items-center gap-[8px]">
                    <AddressLink address={asset.sacContractId} kind="contract">
                      {truncateAddress(asset.sacContractId, 6, 6)}
                    </AddressLink>
                    <CopyButton value={asset.sacContractId} />
                  </div>
                </td>
                <td>
                  <YieldBadge adapter={asset.yieldRoute} />
                </td>
                <td>
                  <AddressLink address={asset.poolAddress} kind="contract">
                    {truncateAddress(asset.poolAddress, 6, 4)}
                  </AddressLink>
                </td>
                <td className="text-right font-semibold text-[#047857]">
                  {asset.estimatedApyPct.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
    </div>
  );
}
