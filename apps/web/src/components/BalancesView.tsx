"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, RefreshCw, X } from "lucide-react";
import { ASSET_LIST, TESTNET_CONFIG, stroopsToDecimal } from "@/lib/config";
import type { LiveTreasurySnapshot } from "@/lib/stellar-server";
import { withdrawYieldWithFreighter } from "@/lib/freighter-client";
import {
  ActionButton,
  Badge,
  Loading,
  PageHead,
  Panel,
  PanelEyebrow,
  Stat,
  Table,
  TxLink,
} from "@/components/app/ui";
import { Square } from "@/components/arche/primitives/Square";
import { useWallet } from "./WalletProvider";

function rawStroopsToNum(raw: string | undefined): number {
  try {
    return Number(BigInt(String(raw || "0"))) / 1e7;
  } catch {
    return 0;
  }
}

function fmtNum(raw: string, maxFrac = 2): string {
  return stroopsToDecimal(raw, 7, maxFrac);
}

export function BalancesView() {
  const wallet = useWallet();
  const [treasury, setTreasury] = useState<LiveTreasurySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAssetSac, setWithdrawAssetSac] = useState<string>(ASSET_LIST[0]!.sacContractId);
  const [withdrawAmount, setWithdrawAmount] = useState("5");
  const [withdrawDest, setWithdrawDest] = useState<string>(TESTNET_CONFIG.accounts.adminPublicKey);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawResult, setWithdrawResult] = useState<{
    txHash: string;
    ledger: number;
    explorerUrl: string;
  } | null>(null);

  const loadTreasury = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/treasury", { cache: "no-store" });
      if (!res.ok) throw new Error(`Could not load balances (HTTP ${res.status})`);
      setTreasury((await res.json()) as LiveTreasurySnapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load balances");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadTreasury(false);
  }, [loadTreasury]);

  useEffect(() => {
    if (wallet.publicKey) setWithdrawDest(wallet.publicKey);
  }, [wallet.publicKey]);

  useEffect(() => {
    if (!withdrawOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setWithdrawOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [withdrawOpen]);

  function openWithdrawModal(sacContractId?: string) {
    if (sacContractId) setWithdrawAssetSac(sacContractId);
    setWithdrawError(null);
    setWithdrawResult(null);
    setWithdrawOpen(true);
  }

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawResult(null);

    if (!wallet.connected || !wallet.publicKey) {
      setWithdrawError("Connect your wallet in the top bar first to withdraw funds.");
      return;
    }

    setWithdrawing(true);
    try {
      const res = await withdrawYieldWithFreighter({
        adminPublicKey: wallet.publicKey,
        assetContractId: withdrawAssetSac,
        amountDecimal: withdrawAmount.trim(),
        destination: withdrawDest.trim(),
      });
      setWithdrawResult(res);
      await loadTreasury(true);
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : "Withdrawal failed");
    } finally {
      setWithdrawing(false);
    }
  }

  const summary = useMemo(() => {
    const dep = rawStroopsToNum(treasury?.totals.totalXlmDepositedRaw);
    const wd = rawStroopsToNum(treasury?.totals.totalXlmWithdrawnRaw);
    const active = Math.max(0, dep - wd);
    const total = Math.max(1, active + wd);
    const activePct = Math.round((active / total) * 100);
    return { dep, wd, active, activePct, withdrawnPct: 100 - activePct };
  }, [treasury]);

  const rows = treasury?.assets ?? [];

  return (
    <div className="space-y-[24px]">
      <PageHead
        eyebrow="Treasury"
        title="Balances"
        aside={
          <div className="flex flex-wrap items-center gap-[10px]">
            <button
              type="button"
              onClick={() => void loadTreasury(true)}
              disabled={refreshing}
              className="arche-mono app-focus inline-flex h-[36px] cursor-pointer items-center gap-[6px] border border-dashed border-arche-line bg-white px-[12px] text-[12px] text-black/70 hover:border-arche-accent hover:text-black disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-arche-accent" : ""}`} />
              <span>Refresh</span>
            </button>
            <ActionButton
              label="Withdraw Funds"
              hoverLabel="Send to Wallet"
              tone="primary"
              size="xs"
              onClick={() => openWithdrawModal()}
            />
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="arche-mono border border-app-alert bg-app-alert/8 px-[16px] py-[12px] text-[12px] text-app-alert"
        >
          {error}
        </div>
      )}

      {/* Visual Split Summary */}
      <Panel eyebrow="Summary" title="Funds Overview">
        {loading ? (
          <Loading label="Loading balances…" />
        ) : (
          <div className="space-y-[20px]">
            <div className="grid grid-cols-1 gap-[20px] sm:grid-cols-3">
              <Stat
                label="Earning Now"
                value={summary.active.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                unit="XLM"
                tone="accent"
                size="lg"
              />
              <Stat
                label="Already Withdrawn"
                value={summary.wd.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                unit="XLM"
                size="lg"
              />
              <Stat
                label="Estimated Yield Rate"
                value={`~${(treasury?.mockVaultApyPct ?? 4.8).toFixed(1)}%`}
                unit="APY"
                size="lg"
              />
            </div>

            <div>
              <div className="flex h-[12px] w-full overflow-hidden border border-dashed border-arche-line bg-white">
                <div
                  className="h-full bg-arche-accent transition-all duration-500"
                  style={{ width: `${summary.activePct}%` }}
                />
                <div
                  className="h-full bg-black transition-all duration-500"
                  style={{ width: `${summary.withdrawnPct}%` }}
                />
              </div>
              <div className="arche-mono mt-[8px] flex flex-wrap items-center justify-between gap-[12px] text-[11px] text-app-muted">
                <span className="inline-flex items-center gap-[6px]">
                  <span className="size-[8px] bg-arche-accent" />
                  Earning Yield ({summary.activePct}%)
                </span>
                <span className="inline-flex items-center gap-[6px]">
                  <span className="size-[8px] bg-black" />
                  Withdrawn ({summary.withdrawnPct}%)
                </span>
              </div>
            </div>
          </div>
        )}
      </Panel>

      {/* Simple 5-Column Currency Table */}
      <Panel eyebrow="Currencies" title="Balances by Currency">
        {loading ? (
          <Loading label="Loading currencies…" />
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Currency</th>
                <th className="text-right">Earning Now</th>
                <th className="text-right">Est. APY</th>
                <th>Yield Pool</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isLive = row.adapterKind === "blend_v2_live";
                const earningRaw = row.mockVaultPrincipalRaw ?? row.netYieldPrincipalRaw;
                return (
                  <tr key={row.assetKey}>
                    <td>
                      <div className="font-semibold text-black">{row.symbol}</div>
                      <div className="text-[11px] text-app-faint">{row.name}</div>
                    </td>
                    <td className="text-right font-semibold text-black">
                      {fmtNum(earningRaw, 2)} {row.symbol}
                    </td>
                    <td className="text-right text-arche-accent">
                      {row.estimatedApyPct.toFixed(1)}%
                    </td>
                    <td>
                      {isLive ? (
                        <Badge tone="live">Live Pool</Badge>
                      ) : (
                        <Badge tone="expired">Demo Pool</Badge>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => openWithdrawModal(row.sacContractId)}
                        className="arche-mono app-focus cursor-pointer border border-dashed border-arche-line bg-white px-[10px] py-[4px] text-[11.5px] font-medium text-black hover:border-arche-accent hover:text-arche-accent"
                      >
                        Withdraw
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>

      {/* Clean Withdraw Modal */}
      {withdrawOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-[16px] backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Withdraw Funds"
          onClick={() => setWithdrawOpen(false)}
        >
          <div
            className="relative w-full max-w-[460px] bg-arche-bg p-[24px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Square className="pointer-events-none" />
            <div className="relative">
              <div className="flex items-start justify-between gap-[12px]">
                <div>
                  <PanelEyebrow text="Payout" />
                  <h2 className="mt-[6px] font-serif text-[32px] leading-[32px] text-black">
                    Withdraw Funds
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setWithdrawOpen(false)}
                  aria-label="Close"
                  className="app-focus inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center border border-dashed border-arche-line bg-white text-black"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleWithdrawSubmit} className="mt-[20px] space-y-[14px]">
                <div>
                  <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                    Currency
                  </label>
                  <select
                    value={withdrawAssetSac}
                    onChange={(e) => setWithdrawAssetSac(e.target.value)}
                    className="wl-field h-[40px] w-full px-[12px] text-[13px]"
                  >
                    {ASSET_LIST.map((a) => (
                      <option key={a.key} value={a.sacContractId}>
                        {a.symbol} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                    Amount
                  </label>
                  <input
                    type="text"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="5"
                    required
                    className="wl-field h-[40px] w-full px-[12px] text-[13px]"
                  />
                </div>

                <div>
                  <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                    Destination Wallet
                  </label>
                  <input
                    type="text"
                    value={withdrawDest}
                    onChange={(e) => setWithdrawDest(e.target.value)}
                    placeholder="G…"
                    required
                    className="wl-field h-[40px] w-full px-[12px] text-[12px]"
                  />
                </div>

                {withdrawError && (
                  <p className="arche-mono border border-app-alert bg-app-alert/8 px-[12px] py-[8px] text-[12px] text-app-alert">
                    {withdrawError}
                  </p>
                )}

                {withdrawResult && (
                  <div className="arche-mono flex items-center justify-between border border-[#059669] bg-[#ecfdf5] px-[12px] py-[10px] text-[12px] text-[#047857]">
                    <span className="inline-flex items-center gap-[6px] font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      Withdrawal sent!
                    </span>
                    <TxLink hash={withdrawResult.txHash} label="View receipt ↗" />
                  </div>
                )}

                <div className="flex justify-end gap-[10px] pt-[6px]">
                  <button
                    type="button"
                    onClick={() => setWithdrawOpen(false)}
                    className="arche-mono h-[38px] cursor-pointer border border-dashed border-arche-line bg-white px-[14px] text-[12px] text-black"
                  >
                    Cancel
                  </button>
                  <ActionButton
                    type="submit"
                    label={withdrawing ? "Sending…" : "Withdraw Now"}
                    hoverLabel="Confirm"
                    tone="primary"
                    size="xs"
                    disabled={withdrawing}
                  />
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
