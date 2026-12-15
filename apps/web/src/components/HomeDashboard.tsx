"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, QrCode, RefreshCw } from "lucide-react";
import { stroopsToDecimal } from "@/lib/config";
import type { LiveTreasurySnapshot } from "@/lib/stellar-server";
import type { StoredInvoice } from "@/lib/store";
import {
  Badge,
  EmptyState,
  Loading,
  PageHead,
  Panel,
  Stat,
  Table,
} from "@/components/app/ui";
import { Button } from "@/components/arche/primitives/Button";

interface InvoicesResponse {
  count: number;
  invoices: StoredInvoice[];
}

function rawStroopsToNum(raw: string | undefined): number {
  try {
    return Number(BigInt(String(raw || "0"))) / 1e7;
  } catch {
    return 0;
  }
}

function fmtCompact(raw: string, maxFrac = 2): string {
  return stroopsToDecimal(raw, 7, maxFrac);
}

function fmtAmount(inv: StoredInvoice): string {
  const num = Number(inv.amountFormatted);
  if (!Number.isFinite(num)) return `${inv.amountFormatted} ${inv.assetCode}`;
  return `${num.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${inv.assetCode}`;
}

export function HomeDashboard() {
  const router = useRouter();
  const [treasury, setTreasury] = useState<LiveTreasurySnapshot | null>(null);
  const [invoices, setInvoices] = useState<StoredInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [tRes, iRes] = await Promise.all([
        fetch("/api/treasury", { cache: "no-store" }),
        fetch("/api/invoices", { cache: "no-store" }),
      ]);
      if (!tRes.ok) throw new Error(`Could not load balances (HTTP ${tRes.status})`);
      setTreasury((await tRes.json()) as LiveTreasurySnapshot);
      if (iRes.ok) {
        const iJson = (await iRes.json()) as InvoicesResponse;
        setInvoices(iJson.invoices ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const metrics = useMemo(() => {
    const xlmDeposited = rawStroopsToNum(treasury?.totals.totalXlmDepositedRaw);
    const xlmWithdrawn = rawStroopsToNum(treasury?.totals.totalXlmWithdrawnRaw);
    const xlmEarning = Math.max(0, xlmDeposited - xlmWithdrawn);
    const usdt0Earning = rawStroopsToNum(treasury?.totals.totalUsdt0ActiveInMockRaw);
    const paidCount = invoices.filter((i) => i.status !== "PENDING").length;
    const waitingCount = Math.max(0, invoices.length - paidCount);
    const totalCount = Math.max(1, invoices.length);
    const paidPct = Math.round((paidCount / totalCount) * 100);

    const totalFlow = Math.max(1, xlmEarning + usdt0Earning + xlmWithdrawn);
    const earningLivePct = Math.round((xlmEarning / totalFlow) * 100);
    const earningDemoPct = Math.round((usdt0Earning / totalFlow) * 100);
    const withdrawnPct = Math.max(0, 100 - earningLivePct - earningDemoPct);

    return {
      xlmDeposited,
      xlmWithdrawn,
      xlmEarning,
      usdt0Earning,
      paidCount,
      waitingCount,
      paidPct,
      earningLivePct,
      earningDemoPct,
      withdrawnPct,
      onChainSettled: treasury?.summary.invoiceCount ?? paidCount,
    };
  }, [treasury, invoices]);

  const chartInvoices = useMemo(() => {
    const slice = invoices.slice(0, 8).reverse();
    const maxVal = Math.max(
      10,
      ...slice.map((i) => {
        const n = Number(i.amountFormatted);
        return Number.isFinite(n) ? n : 0;
      }),
    );
    return { items: slice, maxVal };
  }, [invoices]);

  const recentInvoices = invoices.slice(0, 6);

  return (
    <div className="space-y-[24px]">
      <PageHead
        eyebrow="Overview"
        title="Dashboard"
        aside={
          <div className="flex flex-wrap items-center gap-[10px]">
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              className="arche-mono app-focus inline-flex h-[46px] cursor-pointer items-center gap-[6px] border border-dashed border-arche-line bg-white px-[12px] text-[12px] text-black/70 hover:border-arche-accent hover:text-black disabled:opacity-50"
              title="Refresh live numbers"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-arche-accent" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Button
              label="+ New Invoice"
              hoverLabel="Create Bill"
              href="/invoices?new=1"
              variant="primarySmall"
            />
            <Button
              label="Open POS"
              hoverLabel="Take Payment"
              href="/pos"
              variant="secondarySmall"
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

      {/* 3 Simple Visual KPI Tiles */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-[16px] md:grid-cols-3">
        <Panel eyebrow="Total Received" className="p-[20px]! [&>header]:mb-[12px]!">
          {loading ? (
            <Loading label="Loading…" />
          ) : (
            <Stat
              label="All incoming payments"
              value={fmtCompact(treasury?.totals.totalXlmDepositedRaw ?? "0", 2)}
              unit="XLM"
              size="lg"
              sub={`+ ${fmtCompact(treasury?.totals.totalUsdt0ActiveInMockRaw ?? "0", 2)} USDT0 settled`}
            />
          )}
        </Panel>

        <Panel eyebrow="Earning Yield" className="p-[20px]! [&>header]:mb-[12px]!">
          {loading ? (
            <Loading label="Loading…" />
          ) : (
            <>
              <Stat
                label="Growing automatically"
                value={metrics.xlmEarning.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                unit="XLM · ~4.8% APY"
                tone="accent"
                size="lg"
              />
              <div className="mt-[14px] h-[6px] w-full overflow-hidden bg-arche-accent/15" aria-hidden>
                <div
                  className="h-full bg-arche-accent transition-all duration-500"
                  style={{ width: `${Math.max(12, metrics.earningLivePct)}%` }}
                />
              </div>
            </>
          )}
        </Panel>

        <Panel eyebrow="Paid Invoices" className="p-[20px]! [&>header]:mb-[12px]!">
          {loading ? (
            <Loading label="Loading…" />
          ) : (
            <>
              <Stat
                label="Completed orders"
                value={metrics.onChainSettled}
                unit="paid"
                size="lg"
                sub={
                  metrics.waitingCount > 0
                    ? `${metrics.waitingCount} waiting for payment`
                    : "All invoices paid"
                }
              />
              <div className="mt-[14px] flex h-[6px] w-full overflow-hidden bg-app-expired/20" aria-hidden>
                <div
                  className="h-full bg-[#059669] transition-all duration-500"
                  style={{ width: `${metrics.paidPct}%` }}
                />
              </div>
            </>
          )}
        </Panel>
      </section>

      {/* Visual Charts Row: Payment Bars + Funds Breakdown */}
      <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-12">
        {/* Left: Arche Blueprint Visual Payment Bar Chart */}
        <Panel
          className="lg:col-span-7"
          eyebrow="Activity"
          title="Recent Payments"
          aside={
            <div className="arche-mono flex items-center gap-[14px] text-[11px] text-app-muted">
              <span className="inline-flex items-center gap-[6px]">
                <span className="inline-block size-[8px] bg-arche-accent" />
                Paid &amp; Earning
              </span>
              <span className="inline-flex items-center gap-[6px]">
                <span className="app-hatch inline-block size-[8px] border border-app-expired" />
                Waiting
              </span>
            </div>
          }
        >
          {loading ? (
            <Loading label="Loading chart…" />
          ) : chartInvoices.items.length === 0 ? (
            <EmptyState title="No payments yet">
              Create your first invoice or open the POS to accept a payment.
            </EmptyState>
          ) : (
            <div className="flex flex-1 flex-col justify-end pt-[8px]">
              <div className="grid h-[196px] grid-cols-4 items-end gap-[12px] border-b border-dashed border-arche-line pb-[10px] sm:grid-cols-8">
                {chartInvoices.items.map((inv) => {
                  const val = Math.max(0, Number(inv.amountFormatted) || 0);
                  const heightPct = Math.max(14, Math.round((val / chartInvoices.maxVal) * 100));
                  const isPaid = inv.status !== "PENDING";
                  return (
                    <button
                      key={inv.invoiceId}
                      type="button"
                      onClick={() => router.push(`/invoices?id=${encodeURIComponent(inv.invoiceId)}`)}
                      className="group flex h-full cursor-pointer flex-col items-center justify-end gap-[6px] focus:outline-none"
                      title={`#${inv.invoiceId} · ${inv.buyerName} · ${fmtAmount(inv)}`}
                    >
                      <span className="arche-mono app-num text-[11px] font-medium text-black/70 group-hover:text-arche-accent">
                        {val.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                      </span>
                      <div className="flex w-full max-w-[44px] flex-1 items-end">
                        <div
                          className={`w-full transition-all duration-300 group-hover:opacity-85 ${
                            isPaid
                              ? "bg-arche-accent"
                              : "app-hatch border border-dashed border-app-expired"
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="arche-mono text-[10px] text-app-faint group-hover:text-black">
                        #{inv.invoiceId.slice(-4)}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="arche-mono mt-[10px] flex items-center justify-between text-[11px] text-app-faint">
                <span>Click any bar to inspect receipt</span>
                <span>{chartInvoices.items.length} latest invoices</span>
              </div>
            </div>
          )}
        </Panel>

        {/* Right: Visual Money Flow Breakdown */}
        <Panel
          className="lg:col-span-5"
          eyebrow="Money Flow"
          title="Where Your Funds Are"
          aside={
            <Link href="/balances" className="arche-mono app-link text-[12px]">
              Balances →
            </Link>
          }
        >
          {loading ? (
            <Loading label="Loading…" />
          ) : (
            <div className="flex flex-1 flex-col justify-between gap-[20px]">
              <div>
                {/* Stacked Visual Bar */}
                <div
                  className="flex h-[16px] w-full overflow-hidden border border-dashed border-arche-line bg-white"
                  role="img"
                  aria-label="Funds allocation across earning yield and withdrawn"
                >
                  <div
                    className="h-full bg-arche-accent transition-all duration-500"
                    style={{ width: `${metrics.earningLivePct}%` }}
                  />
                  <div
                    className="h-full bg-app-expired transition-all duration-500"
                    style={{ width: `${metrics.earningDemoPct}%` }}
                  />
                  <div
                    className="h-full bg-black transition-all duration-500"
                    style={{ width: `${metrics.withdrawnPct}%` }}
                  />
                </div>

                {/* Clean 3-row visual legend */}
                <ul className="mt-[18px] divide-y divide-dashed divide-arche-line">
                  <li className="flex items-center justify-between py-[10px]">
                    <span className="arche-mono flex items-center gap-[8px] text-[12.5px] text-black">
                      <span className="size-[9px] shrink-0 bg-arche-accent" />
                      Earning Yield (Live)
                    </span>
                    <span className="arche-mono app-num text-[13px] font-semibold text-arche-accent">
                      {metrics.xlmEarning.toLocaleString("en-US", { maximumFractionDigits: 2 })} XLM
                    </span>
                  </li>
                  <li className="flex items-center justify-between py-[10px]">
                    <span className="arche-mono flex items-center gap-[8px] text-[12.5px] text-black">
                      <span className="size-[9px] shrink-0 bg-app-expired" />
                      Earning Yield (Demo)
                    </span>
                    <span className="arche-mono app-num text-[13px] font-semibold text-black">
                      {metrics.usdt0Earning.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDT0
                    </span>
                  </li>
                  <li className="flex items-center justify-between py-[10px]">
                    <span className="arche-mono flex items-center gap-[8px] text-[12.5px] text-black/75">
                      <span className="size-[9px] shrink-0 bg-black" />
                      Withdrawn to Wallet
                    </span>
                    <span className="arche-mono app-num text-[13px] font-medium text-app-muted">
                      {metrics.xlmWithdrawn.toLocaleString("en-US", { maximumFractionDigits: 2 })} XLM
                    </span>
                  </li>
                </ul>
              </div>

              {/* Clean Quick Actions */}
              <div className="grid grid-cols-2 gap-[10px] border-t border-dashed border-arche-line pt-[14px]">
                <Link
                  href="/pos"
                  className="arche-mono app-focus flex items-center justify-between border border-dashed border-arche-line bg-white px-[12px] py-[10px] text-[12px] font-medium text-black hover:border-arche-accent hover:text-arche-accent"
                >
                  <span className="flex items-center gap-[7px]">
                    <QrCode className="h-3.5 w-3.5 text-arche-accent" />
                    Counter POS
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/balances"
                  className="arche-mono app-focus flex items-center justify-between border border-dashed border-arche-line bg-white px-[12px] py-[10px] text-[12px] font-medium text-black hover:border-arche-accent hover:text-arche-accent"
                >
                  <span>Withdraw</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* Simple 4-Column Recent Invoices Table */}
      <Panel
        eyebrow="Billing"
        title="Recent Invoices"
        aside={
          <Link href="/invoices" className="arche-mono app-link text-[12px]">
            View all ({invoices.length}) →
          </Link>
        }
      >
        {loading ? (
          <Loading label="Loading invoices…" />
        ) : recentInvoices.length === 0 ? (
          <EmptyState title="No invoices yet">
            Click &ldquo;+ New Invoice&rdquo; above to create your first payment request.
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {recentInvoices.map((inv) => {
                const isPaid = inv.status !== "PENDING";
                return (
                  <tr
                    key={inv.invoiceId}
                    onClick={() => router.push(`/invoices?id=${encodeURIComponent(inv.invoiceId)}`)}
                    className="cursor-pointer transition-colors hover:bg-app-wash"
                  >
                    <td className="font-semibold text-black">#{inv.invoiceId}</td>
                    <td>
                      <span className="text-black">{inv.buyerName}</span>
                      {inv.destinationCity && (
                        <span className="ml-[8px] hidden text-[11px] text-app-faint sm:inline">
                          {inv.destinationCity}
                        </span>
                      )}
                    </td>
                    <td className="text-right font-semibold text-black">{fmtAmount(inv)}</td>
                    <td className="text-right">
                      {isPaid ? (
                        <Badge tone="emerald">Paid · Earning</Badge>
                      ) : (
                        <Badge tone="expired">Waiting</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
