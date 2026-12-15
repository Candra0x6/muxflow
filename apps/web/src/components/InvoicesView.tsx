"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  X,
  Zap,
} from "lucide-react";
import { ASSET_LIST, truncateAddress, type AssetKey } from "@/lib/config";
import type { StoredInvoice } from "@/lib/store";
import {
  ActionButton,
  Badge,
  EmptyState,
  Loading,
  PageHead,
  Panel,
  PanelEyebrow,
  Stat,
  Table,
} from "@/components/app/ui";
import { Square } from "@/components/arche/primitives/Square";
import { CopyButton } from "./CopyButton";

type StatusFilter = "all" | "paid" | "pending";

function fmtAmount(inv: StoredInvoice): string {
  const num = Number(inv.amountFormatted);
  if (!Number.isFinite(num)) return `${inv.amountFormatted} ${inv.assetCode}`;
  return `${num.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${inv.assetCode}`;
}

export function InvoicesView() {
  const searchParams = useSearchParams();

  const [invoices, setInvoices] = useState<StoredInvoice[]>([]);
  const [nextInvoiceId, setNextInvoiceId] = useState("1042");
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Create Invoice Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [assetKey, setAssetKey] = useState<AssetKey>("XLM");
  const [amount, setAmount] = useState("25");
  const [buyerName, setBuyerName] = useState("Nordic Specialty Roasters");
  const [reference, setReference] = useState("Java Arabica Order");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Slide-Over Receipt Drawer
  const [drawerInvoiceId, setDrawerInvoiceId] = useState<string | null>(null);
  const [drawerQrUrl, setDrawerQrUrl] = useState<string>("");
  const [demoPaying, setDemoPaying] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const res = await fetch("/api/invoices", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          nextInvoiceId: string;
          invoices: StoredInvoice[];
        };
        setInvoices(data.invoices ?? []);
        setNextInvoiceId(data.nextInvoiceId);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  useEffect(() => {
    const wantNew = searchParams.get("new");
    const wantId = searchParams.get("id");
    if (wantNew === "1") {
      setCreateError(null);
      setCreateOpen(true);
    }
    if (wantId) {
      setDrawerInvoiceId(wantId);
      setDemoError(null);
    }
  }, [searchParams]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (createOpen) setCreateOpen(false);
        else if (drawerInvoiceId) setDrawerInvoiceId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createOpen, drawerInvoiceId]);

  const activeInvoice = useMemo(
    () => (drawerInvoiceId ? invoices.find((i) => i.invoiceId === drawerInvoiceId) ?? null : null),
    [drawerInvoiceId, invoices],
  );

  useEffect(() => {
    if (!activeInvoice) {
      setDrawerQrUrl("");
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(activeInvoice.wAddress, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
      color: { dark: "#000000", light: "#FFFFFF" },
    }).then((url) => {
      if (!cancelled) setDrawerQrUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [activeInvoice]);

  const counts = useMemo(() => {
    const paid = invoices.filter((i) => i.status !== "PENDING").length;
    return { all: invoices.length, paid, pending: invoices.length - paid };
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const isPaid = inv.status !== "PENDING";
      if (statusFilter === "paid" && !isPaid) return false;
      if (statusFilter === "pending" && isPaid) return false;
      if (!q) return true;
      return (
        inv.invoiceId.toLowerCase().includes(q) ||
        inv.buyerName.toLowerCase().includes(q) ||
        inv.assetCode.toLowerCase().includes(q) ||
        inv.reference.toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, searchQuery]);

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: nextInvoiceId,
          assetKey,
          amount: amount.trim(),
          buyerName: buyerName.trim() || "Customer",
          destinationCity: "Global",
          reference: reference.trim() || "Invoice Payment",
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        invoice?: StoredInvoice;
      };
      if (!res.ok || !json.invoice) {
        throw new Error(json.error ?? "Could not create invoice");
      }
      await loadAll(true);
      setCreateOpen(false);
      setDrawerInvoiceId(json.invoice.invoiceId);
      setDemoError(null);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not create invoice");
    } finally {
      setCreating(false);
    }
  }

  async function handleSimulatePay(inv: StoredInvoice) {
    setDemoPaying(true);
    setDemoError(null);
    try {
      const amountXlm =
        inv.assetKey === "XLM" ? inv.amountFormatted.replace(/\.?0+$/, "") || "5" : "5";
      const res = await fetch("/api/demo-pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: inv.invoiceId,
          amountXlm,
          buyerName: inv.buyerName,
          reference: inv.reference,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? "Demo payment failed");
      }
      await loadAll(true);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : "Demo payment failed");
    } finally {
      setDemoPaying(false);
    }
  }

  function handleExportCsv() {
    const header = ["invoice_id", "customer", "amount", "currency", "status", "payment_address", "tx_hash"];
    const rows = invoices.map((inv) => [
      inv.invoiceId,
      `"${inv.buyerName.replace(/"/g, '""')}"`,
      inv.amountFormatted,
      inv.assetCode,
      inv.status,
      inv.wAddress,
      inv.txHash ?? "",
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "muxflow-invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-[24px]">
      <PageHead
        eyebrow="Billing"
        title="Invoices"
        aside={
          <div className="flex flex-wrap items-center gap-[10px]">
            <button
              type="button"
              onClick={handleExportCsv}
              className="arche-mono app-focus inline-flex h-[36px] cursor-pointer items-center gap-[6px] border border-dashed border-arche-line bg-white px-[12px] text-[12px] text-black/75 hover:border-arche-accent hover:text-black"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
              className="arche-mono arche-btn-primary app-focus inline-flex h-[36px] cursor-pointer items-center gap-[6px] bg-black px-[14px] text-[12px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Invoice</span>
            </button>
          </div>
        }
      />

      <Panel eyebrow="All Invoices" className="p-[20px]!">
        {/* Clean Filter & Search Bar */}
        <div className="mb-[18px] flex flex-wrap items-center justify-between gap-[12px]">
          <div className="flex items-center gap-[6px]">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "paid", label: `Paid (${counts.paid})` },
                { id: "pending", label: `Waiting (${counts.pending})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`arche-mono h-[32px] cursor-pointer border px-[12px] text-[12px] font-medium transition-colors ${
                    active
                      ? "border-arche-accent bg-arche-accent text-white"
                      : "border-dashed border-arche-line bg-white text-black/70 hover:border-arche-accent hover:text-black"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-[260px]">
            <Search className="pointer-events-none absolute top-1/2 left-[10px] h-3.5 w-3.5 -translate-y-1/2 text-app-faint" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer or #…"
              className="wl-field h-[34px] w-full pr-[10px] pl-[30px] text-[12px]"
            />
          </div>
        </div>

        {/* Clean 5-Column Table */}
        {loading ? (
          <Loading label="Loading invoices…" />
        ) : filtered.length === 0 ? (
          <EmptyState title="No matching invoices">
            Try changing the filter or create a new invoice.
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th className="text-right">Amount</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv) => {
                const isPaid = inv.status !== "PENDING";
                return (
                  <tr
                    key={inv.invoiceId}
                    onClick={() => {
                      setDrawerInvoiceId(inv.invoiceId);
                      setDemoError(null);
                    }}
                    className="cursor-pointer transition-colors hover:bg-app-wash"
                  >
                    <td className="font-semibold text-black">#{inv.invoiceId}</td>
                    <td>
                      <div className="font-medium text-black">{inv.buyerName}</div>
                      {inv.reference && (
                        <div className="max-w-[260px] truncate text-[11px] text-app-faint">
                          {inv.reference}
                        </div>
                      )}
                    </td>
                    <td className="text-right font-semibold text-black">{fmtAmount(inv)}</td>
                    <td>
                      {isPaid ? (
                        <Badge tone="emerald">Paid · Earning</Badge>
                      ) : (
                        <Badge tone="expired">Waiting</Badge>
                      )}
                    </td>
                    <td className="text-right">
                      <span className="arche-mono text-[12px] font-medium text-arche-accent">
                        Open →
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>

      {/* Create Invoice Modal (Clean 3-Field Form) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-[16px] backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="New Invoice"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="relative w-full max-w-[440px] bg-arche-bg p-[24px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Square className="pointer-events-none" />
            <div className="relative">
              <div className="flex items-start justify-between">
                <div>
                  <PanelEyebrow text={`Invoice #${nextInvoiceId}`} />
                  <h2 className="mt-[6px] font-serif text-[32px] leading-[32px] text-black">
                    New Invoice
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  aria-label="Close"
                  className="inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center border border-dashed border-arche-line bg-white text-black"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreateInvoice} className="mt-[20px] space-y-[14px]">
                <div>
                  <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    required
                    className="wl-field h-[40px] w-full px-[12px] text-[13px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-[12px]">
                  <div>
                    <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                      Amount
                    </label>
                    <input
                      type="text"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                      className="wl-field h-[40px] w-full px-[12px] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                      Currency
                    </label>
                    <select
                      value={assetKey}
                      onChange={(e) => setAssetKey(e.target.value as AssetKey)}
                      className="wl-field h-[40px] w-full px-[10px] text-[13px]"
                    >
                      {ASSET_LIST.map((a) => (
                        <option key={a.key} value={a.key}>
                          {a.symbol}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="wl-field h-[40px] w-full px-[12px] text-[13px]"
                  />
                </div>

                {createError && (
                  <p className="arche-mono border border-app-alert bg-app-alert/8 px-[12px] py-[8px] text-[12px] text-app-alert">
                    {createError}
                  </p>
                )}

                <div className="flex justify-end gap-[10px] pt-[6px]">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="arche-mono h-[38px] cursor-pointer border border-dashed border-arche-line bg-white px-[14px] text-[12px] text-black"
                  >
                    Cancel
                  </button>
                  <ActionButton
                    type="submit"
                    label={creating ? "Creating…" : "Create Invoice"}
                    hoverLabel="Generate QR"
                    tone="primary"
                    size="xs"
                    disabled={creating}
                  />
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Clean Visual Slide-Over Receipt Drawer */}
      {activeInvoice && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Invoice #${activeInvoice.invoiceId}`}
          onClick={() => setDrawerInvoiceId(null)}
        >
          <div
            className="relative flex h-full w-full max-w-[440px] flex-col overflow-y-auto border-l border-dashed border-arche-line bg-arche-bg p-[24px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-[12px] border-b border-dashed border-arche-line pb-[16px]">
              <div>
                <PanelEyebrow text={`Invoice #${activeInvoice.invoiceId}`} />
                <h2 className="mt-[6px] font-serif text-[32px] leading-[34px] text-black">
                  {activeInvoice.buyerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerInvoiceId(null)}
                aria-label="Close drawer"
                className="inline-flex h-[32px] w-[32px] shrink-0 cursor-pointer items-center justify-center border border-dashed border-arche-line bg-white text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Amount & Status */}
            <div className="mt-[20px] flex items-end justify-between gap-[12px]">
              <Stat
                label={activeInvoice.reference || "Amount Due"}
                value={Number(activeInvoice.amountFormatted).toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}
                unit={activeInvoice.assetCode}
                size="lg"
              />
              {activeInvoice.status !== "PENDING" ? (
                <Badge tone="emerald">Paid · Earning</Badge>
              ) : (
                <Badge tone="expired">Waiting</Badge>
              )}
            </div>

            {/* Paid Confirmation Banner */}
            {activeInvoice.status !== "PENDING" && (
              <div className="mt-[18px] border border-[#059669] bg-[#ecfdf5] p-[14px]">
                <div className="arche-mono flex items-center gap-[8px] text-[13px] font-semibold text-[#047857]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Paid — Earning ~{activeInvoice.estimatedApyPct.toFixed(1)}% Yield</span>
                </div>
                {activeInvoice.explorerUrl && (
                  <a
                    href={activeInvoice.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="arche-mono mt-[8px] inline-flex items-center gap-[5px] text-[12px] font-medium text-[#047857] underline"
                  >
                    <span>View Payment Receipt</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            {/* Big Scannable QR Code */}
            <div className="relative mt-[20px] flex flex-col items-center bg-white p-[20px]">
              <Square className="pointer-events-none" />
              {drawerQrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={drawerQrUrl}
                  alt={`QR Code for Invoice #${activeInvoice.invoiceId}`}
                  width={220}
                  height={220}
                  className="relative h-[220px] w-[220px]"
                />
              ) : (
                <div className="h-[220px] w-[220px] animate-pulse bg-arche-bg" />
              )}

              <div className="relative mt-[14px] flex w-full items-center justify-between gap-[8px] border-t border-dashed border-arche-line pt-[12px]">
                <div className="min-w-0">
                  <p className="arche-mono text-[10px] tracking-[0.08em] text-app-faint uppercase">
                    Payment Address
                  </p>
                  <p className="arche-mono truncate text-[12px] font-medium text-black">
                    {truncateAddress(activeInvoice.wAddress, 10, 8)}
                  </p>
                </div>
                <CopyButton value={activeInvoice.wAddress} label="Copy" />
              </div>
            </div>

            {/* Action for Pending Invoice */}
            {activeInvoice.status === "PENDING" && (
              <div className="mt-[18px] space-y-[10px]">
                <button
                  type="button"
                  disabled={demoPaying}
                  onClick={() => void handleSimulatePay(activeInvoice)}
                  className="arche-mono arche-btn-primary flex h-[44px] w-full cursor-pointer items-center justify-center gap-[8px] bg-black px-[16px] text-[13px] font-semibold text-white disabled:opacity-50"
                >
                  {demoPaying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Processing (~5s)…</span>
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4" />
                      <span>Simulate Customer Pay (Demo)</span>
                    </>
                  )}
                </button>
                {demoError && (
                  <p className="arche-mono border border-app-alert bg-app-alert/8 px-[10px] py-[8px] text-[11.5px] text-app-alert">
                    {demoError}
                  </p>
                )}
              </div>
            )}

            {/* Quiet Footer Link to Developer Logs */}
            <div className="mt-auto flex items-center justify-between border-t border-dashed border-arche-line pt-[16px]">
              <Link
                href={`/pos?invoiceId=${encodeURIComponent(activeInvoice.invoiceId)}`}
                className="arche-mono app-link text-[12px] text-black"
              >
                Open in POS →
              </Link>
              <Link
                href="/developers/webhooks"
                className="arche-mono text-[11px] text-app-faint hover:text-arche-accent"
              >
                Developer logs →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
