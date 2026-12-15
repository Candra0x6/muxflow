"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import {
  U64_MAX,
  decodeInvoiceAddress,
  encodeInvoiceAddress,
  validateStellarAddress,
} from "@muxflow/w-compat/strkey";
import {
  WALLET_COMPAT_MATRIX,
  type WalletCompatResult,
} from "@muxflow/w-compat/wallet-probe";
import { TESTNET_CONFIG } from "@/lib/config";
import {
  ActionButton,
  Badge,
  EmptyState,
  Loading,
  PageHead,
  Panel,
  Stat,
  Table,
} from "@/components/app/ui";
import { CopyButton } from "./CopyButton";

interface ProbeResponse {
  probedAt: string;
  sampleWAddress: string;
  rpcUrl: string;
  sdk: WalletCompatResult;
  rpc: WalletCompatResult;
}

const DEFAULT_CONTRACT = TESTNET_CONFIG.contracts.muxflowTreasuryId;
const SAMPLE_W_1001 = encodeInvoiceAddress(DEFAULT_CONTRACT, 1001n);
const CORRUPTED_W = `${SAMPLE_W_1001.slice(0, -1)}${SAMPLE_W_1001.endsWith("A") ? "B" : "A"}`;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function CompatPlaygroundInner() {
  const searchParams = useSearchParams();
  const queryAddr = searchParams.get("addr");

  // 1. Live StrKey Inspector state
  const [inspectInput, setInspectInput] = useState(queryAddr?.trim() || SAMPLE_W_1001);
  const [loadedFromQuery, setLoadedFromQuery] = useState(Boolean(queryAddr?.trim()));

  useEffect(() => {
    const trimmed = queryAddr?.trim();
    if (trimmed) {
      setInspectInput(trimmed);
      setLoadedFromQuery(true);
    }
  }, [queryAddr]);

  const inspection = useMemo(() => {
    const trimmed = inspectInput.trim();
    const report = validateStellarAddress(trimmed);
    let decoded: ReturnType<typeof decodeInvoiceAddress> | null = null;
    if (report.valid && report.kind === "muxed_contract") {
      try {
        decoded = decodeInvoiceAddress(trimmed);
      } catch {
        decoded = null;
      }
    }
    return { report, decoded };
  }, [inspectInput]);

  // 2. Deterministic Encoder state
  const [encContract, setEncContract] = useState<string>(DEFAULT_CONTRACT);
  const [encInvoiceId, setEncInvoiceId] = useState("1042");

  const encodedOutput = useMemo(() => {
    try {
      const w = encodeInvoiceAddress(encContract.trim(), encInvoiceId.trim());
      const rt = decodeInvoiceAddress(w);
      return {
        ok: true as const,
        wAddress: w,
        roundtripMatches:
          rt.contractId === encContract.trim() &&
          rt.invoiceId.toString() === encInvoiceId.trim(),
        invoiceIdBig: rt.invoiceId.toString(),
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid inputs",
      };
    }
  }, [encContract, encInvoiceId]);

  // 3. Live RPC Probe state
  const [probing, setProbing] = useState(false);
  const [probeData, setProbeData] = useState<ProbeResponse | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);

  async function runLiveRpcProbe() {
    setProbing(true);
    setProbeError(null);
    try {
      const targetW = encodedOutput.ok ? encodedOutput.wAddress : SAMPLE_W_1001;
      const res = await fetch(
        `/api/compat/probe?wAddress=${encodeURIComponent(targetW)}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error(`Probe failed (${res.status})`);
      const json = (await res.json()) as ProbeResponse;
      setProbeData(json);
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : "RPC probe error");
    } finally {
      setProbing(false);
    }
  }

  const walletProfiles = Object.values(WALLET_COMPAT_MATRIX);

  return (
    <div className="flex flex-col gap-[28px]">
      <PageHead
        eyebrow="@MUXFLOW/W-COMPAT · PROTOCOL 30 BELL CAP-84 TOOLKIT"
        title="CAP-84 W… StrKey & Compatibility Lab"
        description="Inspect SEP-23 version bytes (0xb0 / 0x10 / 0x60 / 0x30), verify CRC16-XModem checksums, encode deterministic W… addresses up to u64::MAX, and probe live Soroban Testnet RPC."
        aside={
          <ActionButton
            tone="accent"
            size="small"
            label={probing ? "Probing Testnet RPC…" : "Probe Soroban Testnet RPC (Protocol 30)"}
            hoverLabel="Run Live RPC Probe"
            onClick={() => void runLiveRpcProbe()}
            disabled={probing}
          />
        }
      />

      {loadedFromQuery && (
        <div className="arche-mono flex flex-wrap items-center justify-between gap-[10px] border border-dashed border-arche-accent bg-app-wash px-[16px] py-[10px] text-[12px] text-black">
          <span>
            Auto-loaded address from <code className="font-semibold text-arche-accent">?addr=</code>{" "}
            into the StrKey Inspector below.
          </span>
          <button
            type="button"
            onClick={() => setLoadedFromQuery(false)}
            className="app-link cursor-pointer font-semibold text-arche-accent"
          >
            Dismiss
          </button>
        </div>
      )}

      {probeError && (
        <EmptyState title="Soroban RPC probe error" tone="alert">
          {probeError}
        </EmptyState>
      )}

      {/* Live Protocol 30 RPC Probe Results Card */}
      {probeData && (
        <Panel
          eyebrow="LIVE PROTOCOL 30 COMPATIBILITY PROBE"
          title="Soroban Testnet RPC & SDK Probe"
          description={`${probeData.rpcUrl} · Probed at ${new Date(probeData.probedAt).toLocaleTimeString()}`}
          aside={<Badge tone="live">LIVE TELEMETRY</Badge>}
        >
          <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
            {[probeData.rpc, probeData.sdk].map((res) => (
              <div
                key={res.target}
                className="flex flex-col gap-[14px] border border-dashed border-arche-line bg-white p-[18px]"
              >
                <div className="flex items-start justify-between gap-[12px]">
                  <Stat
                    label={`TARGET: ${res.target.toUpperCase()}`}
                    value={res.latencyMs}
                    unit="ms"
                    tone="emerald"
                  />
                  <Badge tone="accent">MODE: {res.recommendedMode}</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-[8px]">
                  <Badge tone={res.supportsWStrkey ? "emerald" : "alert"}>
                    W… STRKEY: {res.supportsWStrkey ? "PASS" : "FAIL"}
                  </Badge>
                  <Badge tone={res.supportsWSimulation ? "emerald" : "alert"}>
                    W… XDR SIMULATION: {res.supportsWSimulation ? "PASS" : "FAIL"}
                  </Badge>
                </div>

                <p className="arche-mono border-t border-dashed border-arche-line pt-[10px] text-[12px] leading-[19px] text-app-muted">
                  {res.notes}
                </p>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Inspector + Deterministic Encoder Grid */}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-12">
        {/* Live StrKey Inspector */}
        <Panel
          eyebrow="VALIDATESTELLARADDRESS()"
          title="StrKey Inspector"
          aside={<Badge tone="neutral">SEP-23 0xB0 / 0x10 / 0x60 / 0x30</Badge>}
          className="lg:col-span-6"
        >
          <div className="flex flex-col gap-[16px]">
            {/* Sample quick-load presets */}
            <div className="flex flex-wrap gap-[6px]">
              {[
                { label: "Live W… (#1001)", value: SAMPLE_W_1001 },
                { label: "Treasury C…", value: DEFAULT_CONTRACT },
                { label: "Admin G…", value: TESTNET_CONFIG.accounts.adminPublicKey },
                { label: "Bad CRC16", value: CORRUPTED_W },
              ].map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setInspectInput(sample.value);
                    setLoadedFromQuery(false);
                  }}
                  className="arche-mono app-focus cursor-pointer border border-dashed border-arche-line bg-white px-[10px] py-[5px] text-[11px] font-medium text-black/75 transition-colors hover:border-arche-accent hover:bg-app-wash hover:text-arche-accent"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="strkey-inspect-input"
                className="arche-mono mb-[6px] block text-[11px] tracking-[0.06em] text-app-faint uppercase"
              >
                Paste any Stellar Address (W…, C…, M…, G…)
              </label>
              <textarea
                id="strkey-inspect-input"
                rows={2}
                value={inspectInput}
                onChange={(e) => {
                  setInspectInput(e.target.value);
                  setLoadedFromQuery(false);
                }}
                className="wl-field w-full p-[12px] text-[12px] leading-[19px] break-all"
              />
            </div>

            {/* Validation Breakdown */}
            <div className="flex flex-col gap-[14px] border border-dashed border-arche-line bg-white p-[16px]">
              <div className="flex flex-wrap items-center justify-between gap-[8px]">
                <Badge tone={inspection.report.valid ? "emerald" : "alert"}>
                  {inspection.report.valid ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <XCircle className="h-3 w-3" />
                  )}
                  {inspection.report.valid ? "VALID SEP-23 STRKEY" : "INVALID STRKEY"}
                </Badge>
                <span className="arche-mono text-[11px] text-app-faint tabular-nums">
                  LEN = {inspectInput.trim().length} CHARS
                </span>
              </div>

              {inspection.report.error && (
                <div
                  role="alert"
                  className="arche-mono border border-dashed border-app-alert bg-app-alert/5 px-[12px] py-[8px] text-[12px] text-app-alert"
                >
                  {inspection.report.error}
                </div>
              )}

              <div className="grid grid-cols-3 gap-[10px]">
                <div className="border border-dashed border-arche-line bg-arche-bg p-[10px]">
                  <div className="arche-mono text-[10px] tracking-[0.06em] text-app-faint uppercase">
                    Address Kind
                  </div>
                  <div className="arche-mono mt-[4px] text-[12px] font-semibold text-black">
                    {inspection.report.kind}
                  </div>
                </div>
                <div className="border border-dashed border-arche-line bg-arche-bg p-[10px]">
                  <div className="arche-mono text-[10px] tracking-[0.06em] text-app-faint uppercase">
                    Version Byte
                  </div>
                  <div className="arche-mono mt-[4px] text-[12px] font-semibold text-arche-accent">
                    {inspection.report.versionByte !== undefined
                      ? `0x${inspection.report.versionByte.toString(16).padStart(2, "0")}`
                      : "—"}
                  </div>
                </div>
                <div className="border border-dashed border-arche-line bg-arche-bg p-[10px]">
                  <div className="arche-mono text-[10px] tracking-[0.06em] text-app-faint uppercase">
                    CRC16-XModem
                  </div>
                  <div
                    className={`arche-mono mt-[4px] text-[12px] font-semibold ${
                      inspection.report.checksumValid ? "text-[#047857]" : "text-app-alert"
                    }`}
                  >
                    {inspection.report.checksumValid ? "VALID" : "MISMATCH"}
                  </div>
                </div>
              </div>

              {inspection.decoded && (
                <div className="space-y-[12px] border-t border-dashed border-arche-line pt-[12px]">
                  <div className="flex items-center justify-between gap-[8px]">
                    <span className="arche-mono text-[11px] tracking-[0.04em] text-app-faint uppercase">
                      Decoded Base Contract (C…)
                    </span>
                    <CopyButton value={inspection.decoded.contractId} label="Copy C…" />
                  </div>
                  <div className="arche-mono border border-dashed border-arche-line bg-arche-bg px-[12px] py-[8px] text-[12px] text-black break-all">
                    {inspection.decoded.contractId}
                  </div>

                  <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
                    <div className="border border-dashed border-[#059669] bg-[#059669]/10 p-[12px]">
                      <div className="arche-mono text-[10px] tracking-[0.06em] text-[#047857] uppercase">
                        Decoded u64 invoiceId (to_muxed_id)
                      </div>
                      <div className="arche-mono mt-[4px] text-[16px] font-semibold text-[#047857] tabular-nums">
                        {inspection.decoded.invoiceId.toString()}
                      </div>
                    </div>
                    <div className="border border-dashed border-arche-line bg-arche-bg p-[12px]">
                      <div className="arche-mono text-[10px] tracking-[0.06em] text-app-faint uppercase">
                        32-Byte Raw Contract Payload (hex)
                      </div>
                      <div className="arche-mono mt-[4px] truncate text-[11px] text-app-muted">
                        {bytesToHex(inspection.decoded.rawContractBytes)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Panel>

        {/* Deterministic C... + u64 -> W... Encoder */}
        <Panel
          eyebrow="ENCODEINVOICEADDRESS()"
          title="C… + u64 → W… Encoder"
          aside={<Badge tone="emerald">0 STROOPS</Badge>}
          className="lg:col-span-6"
        >
          <div className="flex flex-col gap-[16px]">
            <div>
              <label
                htmlFor="encoder-contract-input"
                className="arche-mono mb-[6px] block text-[11px] tracking-[0.06em] text-app-faint uppercase"
              >
                Base Treasury Contract ID (56-char C…)
              </label>
              <input
                id="encoder-contract-input"
                type="text"
                value={encContract}
                onChange={(e) => setEncContract(e.target.value)}
                className="wl-field h-[38px] w-full px-[12px] text-[12px]"
              />
            </div>

            <div>
              <div className="mb-[6px] flex flex-wrap items-center justify-between gap-[8px]">
                <label
                  htmlFor="encoder-invoice-id"
                  className="arche-mono text-[11px] tracking-[0.06em] text-app-faint uppercase"
                >
                  Unsigned 64-bit Invoice ID (0 .. 2⁶⁴ - 1)
                </label>
                <div className="flex flex-wrap items-center gap-[4px]">
                  {["0", "1001", "1042", U64_MAX.toString()].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEncInvoiceId(preset)}
                      className={`arche-mono app-focus cursor-pointer border px-[8px] py-[2px] text-[10px] font-semibold transition-colors ${
                        encInvoiceId === preset
                          ? "border-arche-accent bg-arche-accent text-white"
                          : "border-dashed border-arche-line bg-white text-black/70 hover:border-arche-accent hover:text-arche-accent"
                      }`}
                    >
                      {preset === U64_MAX.toString() ? "u64::MAX" : preset}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="encoder-invoice-id"
                type="text"
                value={encInvoiceId}
                onChange={(e) => setEncInvoiceId(e.target.value)}
                className="wl-field h-[38px] w-full px-[12px] text-[13px] tabular-nums"
              />
            </div>

            {encodedOutput.ok ? (
              <div className="arche-code arche-mono flex flex-col gap-[12px] bg-[#111111] p-[16px] text-white">
                <div className="flex flex-wrap items-center justify-between gap-[8px] border-b border-dashed border-white/20 pb-[10px]">
                  <span className="text-[11px] font-semibold tracking-[0.06em] text-emerald-300 uppercase">
                    69-Char CAP-84 W… Address
                  </span>
                  <div className="flex items-center gap-[8px]">
                    <CopyButton value={encodedOutput.wAddress} label="Copy W…" variant="dark" />
                    <button
                      type="button"
                      onClick={() => {
                        setInspectInput(encodedOutput.wAddress);
                        setLoadedFromQuery(false);
                      }}
                      className="arche-mono app-focus inline-flex h-[26px] cursor-pointer items-center border border-arche-accent bg-arche-accent px-[10px] text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      Inspect →
                    </button>
                  </div>
                </div>
                <div className="border border-dashed border-white/20 bg-white/[0.04] p-[12px] text-[12px] leading-[19px] text-emerald-300 break-all">
                  {encodedOutput.wAddress}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-[8px] text-[11px] text-white/60">
                  <span>
                    Round-Trip Verify:{" "}
                    <strong className="text-emerald-300">
                      {encodedOutput.roundtripMatches ? "EXACT MATCH" : "MISMATCH"}
                    </strong>
                  </span>
                  <span>Layout: [0xb0][32B C…][8B BE u64][2B CRC16]</span>
                </div>
              </div>
            ) : (
              <div
                role="alert"
                className="arche-mono border border-dashed border-app-alert bg-app-alert/5 p-[14px] text-[12px] text-app-alert"
              >
                {encodedOutput.error}
              </div>
            )}
          </div>
        </Panel>
      </div>

      {/* Wallet Compatibility Matrix */}
      <Panel
        eyebrow="WALLET_COMPAT_MATRIX · @MUXFLOW/W-COMPAT"
        title="Stellar Protocol 30 CAP-84 Wallet Matrix"
        description="Live export of WALLET_COMPAT_MATRIX from @muxflow/w-compat guiding automatic settlement routing between Path A, Path B, and legacy fallback."
        aside={<Badge tone="accent">{walletProfiles.length} PROFILES</Badge>}
      >
        <Table>
          <thead>
            <tr>
              <th>Wallet / Client</th>
              <th>W… Send UI</th>
              <th>Soroban XDR Signing</th>
              <th>Recommended Mode</th>
              <th>Engineering Rationale</th>
            </tr>
          </thead>
          <tbody>
            {walletProfiles.map((wp) => (
              <tr key={wp.walletId}>
                <td className="align-top">
                  <div className="font-semibold text-black">{wp.displayName}</div>
                  {wp.minVersion && (
                    <div className="text-[11px] text-app-faint">min v{wp.minVersion}</div>
                  )}
                </td>
                <td className="align-top">
                  {wp.supportsDirectSendUi ? (
                    <Badge tone="emerald">NATIVE W…</Badge>
                  ) : (
                    <Badge tone="neutral">G…/M… ONLY</Badge>
                  )}
                </td>
                <td className="align-top">
                  {wp.supportsSorobanXdrSigning ? (
                    <Badge tone="emerald">SUPPORTED</Badge>
                  ) : (
                    <Badge tone="alert">PRE-CAP-84</Badge>
                  )}
                </td>
                <td className="align-top">
                  <Badge
                    tone={
                      wp.recommendedMode === "direct_w_transfer"
                        ? "emerald"
                        : wp.recommendedMode === "atomic_pay_invoice"
                          ? "accent"
                          : "expired"
                    }
                  >
                    {wp.recommendedMode}
                  </Badge>
                </td>
                <td className="align-top whitespace-normal max-w-[420px] text-[12px] text-app-muted">
                  {wp.notes}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
    </div>
  );
}

export function CompatPlayground() {
  return (
    <Suspense fallback={<Loading label="Loading @muxflow/w-compat CAP-84 Lab…" />}>
      <CompatPlaygroundInner />
    </Suspense>
  );
}
