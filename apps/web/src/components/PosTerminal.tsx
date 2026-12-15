"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  Loader2,
  Printer,
  Tablet,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react";
import { ASSET_LIST, ASSETS, truncateAddress, type AssetKey } from "@/lib/config";
import type { StoredInvoice } from "@/lib/store";
import { payInvoiceWithFreighter } from "@/lib/freighter-client";
import { Badge, PageHead, Panel } from "@/components/app/ui";
import { Square } from "@/components/arche/primitives/Square";
import { useWallet } from "./WalletProvider";
import { CopyButton } from "./CopyButton";

interface PosStatusPayload {
  id: number;
  invoiceId: string;
  status: "PENDING" | "PAID" | "PAID_AND_YIELDING";
  st: string;
  wAddress: string;
  assetCode: string;
  amountFormatted: string;
  txHash: string | null;
  explorerUrl: string | null;
  apy: number;
}

type PosMode = "tablet" | "esp32";

const PRESETS = [
  { label: "Coffee Sample", amount: "5", desc: "2 kg box" },
  { label: "Roast Lot", amount: "15", desc: "10 kg bag" },
  { label: "Export Crate", amount: "25", desc: "25 kg lot" },
] as const;

export function PosTerminal() {
  const wallet = useWallet();
  const searchParams = useSearchParams();

  const [mode, setMode] = useState<PosMode>("tablet");
  const [showHardwareCode, setShowHardwareCode] = useState(false);

  const [assetKey, setAssetKey] = useState<AssetKey>("XLM");
  const [amountInput, setAmountInput] = useState("5");
  const [buyerName, setBuyerName] = useState("Walk-In Customer");

  const [activeInvoice, setActiveInvoice] = useState<StoredInvoice | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [statusData, setStatusData] = useState<PosStatusPayload | null>(null);
  const [minting, setMinting] = useState(false);
  const [demoPaying, setDemoPaying] = useState(false);
  const [walletPaying, setWalletPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const generateQr = useCallback(async (wAddr: string) => {
    const url = await QRCode.toDataURL(wAddr, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
      color: { dark: "#000000", light: "#FFFFFF" },
    });
    setQrDataUrl(url);
  }, []);

  const createCounterOrder = useCallback(
    async (opts?: { id?: string; asset?: AssetKey; amount?: string; buyer?: string }) => {
      setMinting(true);
      setPayError(null);
      setStatusData(null);
      try {
        const res = await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            invoiceId: opts?.id || undefined,
            assetKey: opts?.asset ?? assetKey,
            amount: (opts?.amount ?? amountInput).trim() || "5",
            buyerName: (opts?.buyer ?? buyerName).trim() || "Walk-In Customer",
            destinationCity: "Counter POS",
            reference: "POS Sale",
          }),
        });
        const json = (await res.json()) as {
          error?: string;
          invoice?: StoredInvoice;
          qrDataUrl?: string;
        };
        if (!res.ok || !json.invoice) {
          throw new Error(json.error ?? "Could not start order");
        }
        setActiveInvoice(json.invoice);
        if (json.qrDataUrl) setQrDataUrl(json.qrDataUrl);
        else await generateQr(json.invoice.wAddress);
      } catch (err) {
        setPayError(err instanceof Error ? err.message : "Could not start order");
      } finally {
        setMinting(false);
      }
    },
    [amountInput, assetKey, buyerName, generateQr],
  );

  useEffect(() => {
    let cancelled = false;
    if (searchParams.get("mode") === "esp32") setMode("esp32");

    async function init() {
      const reqId = searchParams.get("invoiceId");
      const res = await fetch("/api/invoices", { cache: "no-store" });
      if (!res.ok || cancelled) return;
      const data = (await res.json()) as {
        nextInvoiceId: string;
        invoices: StoredInvoice[];
      };

      if (reqId) {
        const found = data.invoices.find((i) => i.invoiceId === reqId);
        if (found && !cancelled) {
          setActiveInvoice(found);
          setAssetKey(found.assetKey);
          setAmountInput(found.amountFormatted.replace(/\.?0+$/, "") || "5");
          setBuyerName(found.buyerName);
          await generateQr(found.wAddress);
          const stRes = await fetch(`/api/pos/status/${found.invoiceId}`, { cache: "no-store" });
          if (stRes.ok && !cancelled) {
            setStatusData((await stRes.json()) as PosStatusPayload);
          }
          return;
        }
      }

      if (!cancelled) {
        await createCounterOrder({ id: data.nextInvoiceId, asset: "XLM", amount: "5" });
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isPaid =
    statusData?.status === "PAID_AND_YIELDING" ||
    statusData?.status === "PAID" ||
    activeInvoice?.status === "PAID_AND_YIELDING" ||
    activeInvoice?.status === "PAID";

  useEffect(() => {
    if (!activeInvoice || isPaid) {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    const invoiceId = activeInvoice.invoiceId;
    async function poll() {
      try {
        const res = await fetch(`/api/pos/status/${invoiceId}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as PosStatusPayload;
        setStatusData(json);
        if (json.status === "PAID_AND_YIELDING" || json.status === "PAID") {
          setActiveInvoice((prev) =>
            prev
              ? {
                  ...prev,
                  status: json.status,
                  txHash: json.txHash ?? prev.txHash,
                  explorerUrl: json.explorerUrl ?? prev.explorerUrl,
                }
              : prev,
          );
        }
      } catch {
        // ignore transient poll errors
      }
    }

    void poll();
    pollTimerRef.current = setInterval(() => void poll(), 3000);
    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [activeInvoice, isPaid]);

  async function handleDemoPay() {
    if (!activeInvoice) return;
    setDemoPaying(true);
    setPayError(null);
    try {
      const amountXlm =
        activeInvoice.assetKey === "XLM"
          ? activeInvoice.amountFormatted.replace(/\.?0+$/, "") || "5"
          : amountInput.trim() || "5";

      const res = await fetch("/api/demo-pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: activeInvoice.invoiceId,
          amountXlm,
          buyerName: activeInvoice.buyerName,
          reference: activeInvoice.reference,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        txHash?: string;
        explorerUrl?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? "Demo payment failed");
      }

      setActiveInvoice((prev) =>
        prev
          ? {
              ...prev,
              status: "PAID_AND_YIELDING",
              txHash: json.txHash ?? prev.txHash,
              explorerUrl: json.explorerUrl ?? prev.explorerUrl,
            }
          : prev,
      );
      const stRes = await fetch(`/api/pos/status/${activeInvoice.invoiceId}`, { cache: "no-store" });
      if (stRes.ok) setStatusData((await stRes.json()) as PosStatusPayload);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Demo payment failed");
    } finally {
      setDemoPaying(false);
    }
  }

  async function handleWalletPay() {
    if (!activeInvoice) return;
    if (!wallet.connected || !wallet.publicKey) {
      setPayError("Connect your wallet in the top bar first.");
      return;
    }
    setWalletPaying(true);
    setPayError(null);
    try {
      const res = await payInvoiceWithFreighter({
        payerPublicKey: wallet.publicKey,
        wAddress: activeInvoice.wAddress,
        assetContractId: ASSETS[activeInvoice.assetKey].sacContractId,
        amountDecimal: activeInvoice.amountFormatted,
      });
      setActiveInvoice((prev) =>
        prev
          ? {
              ...prev,
              status: "PAID_AND_YIELDING",
              txHash: res.txHash,
              explorerUrl: res.explorerUrl,
            }
          : prev,
      );
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Wallet payment failed");
    } finally {
      setWalletPaying(false);
    }
  }

  async function handleNewSale() {
    const res = await fetch("/api/invoices", { cache: "no-store" });
    let nextId: string | undefined;
    if (res.ok) {
      const data = (await res.json()) as { nextInvoiceId: string };
      nextId = data.nextInvoiceId;
    }
    await createCounterOrder({ id: nextId });
  }

  const displayAmount = activeInvoice
    ? `${Number(activeInvoice.amountFormatted).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${activeInvoice.assetCode}`
    : `${amountInput} ${ASSETS[assetKey].symbol}`;

  const esp32CompactJson = JSON.stringify({
    id: Number(activeInvoice?.invoiceId ?? 1042),
    st: isPaid ? "PAID_YIELD" : "PENDING",
    amt: displayAmount,
    apy: statusData?.apy ?? 4.8,
  });

  const esp32Snippet = `#include <WiFi.h>
#include <HTTPClient.h>

void pollMuxFlowPos(int invoiceId) {
  HTTPClient http;
  http.begin("https://muxflow.pages.dev/api/pos/status/" + String(invoiceId));
  if (http.GET() == 200) {
    String json = http.getString(); // ~120 bytes
    if (json.indexOf("PAID_YIELD") > 0) showGreenConfirmedScreen();
  }
  http.end();
}`;

  return (
    <div className="space-y-[24px]">
      <PageHead
        eyebrow="Point of Sale"
        title="Counter POS"
        aside={
          <div className="flex flex-wrap items-center gap-[8px]">
            <div className="inline-flex border border-dashed border-arche-line bg-white p-[3px]">
              <button
                type="button"
                onClick={() => setMode("tablet")}
                className={`arche-mono inline-flex h-[30px] cursor-pointer items-center gap-[6px] px-[12px] text-[12px] font-medium transition-colors ${
                  mode === "tablet"
                    ? "bg-black text-white"
                    : "text-black/65 hover:text-black"
                }`}
              >
                <Tablet className="h-3.5 w-3.5" />
                <span>Cashier</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("esp32")}
                className={`arche-mono inline-flex h-[30px] cursor-pointer items-center gap-[6px] px-[12px] text-[12px] font-medium transition-colors ${
                  mode === "esp32"
                    ? "bg-black text-white"
                    : "text-black/65 hover:text-black"
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>Mini Display</span>
              </button>
            </div>

            <Link
              href={
                activeInvoice
                  ? `/pos/standee?invoiceId=${encodeURIComponent(activeInvoice.invoiceId)}`
                  : "/pos/standee"
              }
              className="arche-mono app-focus inline-flex h-[36px] items-center gap-[6px] border border-dashed border-arche-line bg-white px-[12px] text-[12px] font-medium text-black hover:border-arche-accent hover:text-arche-accent"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print QR Card</span>
            </Link>
          </div>
        }
      />

      {mode === "tablet" ? (
        <div className="grid grid-cols-1 gap-[20px] lg:grid-cols-12">
          {/* Left: Clean Order Pad */}
          <Panel className="lg:col-span-5" eyebrow="1 · Order" title="Enter Amount">
            <div className="space-y-[18px]">
              {/* Tap-friendly Quick Presets */}
              <div className="grid grid-cols-3 gap-[8px]">
                {PRESETS.map((p) => {
                  const selected = amountInput === p.amount && assetKey === "XLM";
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setAmountInput(p.amount);
                        setAssetKey("XLM");
                      }}
                      className={`arche-mono cursor-pointer border p-[10px] text-left transition-colors ${
                        selected
                          ? "border-arche-accent bg-app-wash text-black"
                          : "border-dashed border-arche-line bg-white text-black/80 hover:border-arche-accent"
                      }`}
                    >
                      <div className="text-[12px] font-semibold">{p.label}</div>
                      <div className="mt-[2px] text-[11px] text-arche-accent">{p.amount} XLM</div>
                      <div className="text-[10px] text-app-faint">{p.desc}</div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-[12px]">
                <div>
                  <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                    Amount
                  </label>
                  <input
                    type="text"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="wl-field h-[44px] w-full px-[12px] text-[18px] font-semibold"
                  />
                </div>
                <div>
                  <label className="arche-mono mb-[6px] block text-[11px] font-medium text-app-muted uppercase">
                    Currency
                  </label>
                  <select
                    value={assetKey}
                    onChange={(e) => setAssetKey(e.target.value as AssetKey)}
                    className="wl-field h-[44px] w-full px-[10px] text-[14px]"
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
                  Customer (optional)
                </label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="wl-field h-[40px] w-full px-[12px] text-[13px]"
                />
              </div>

              <button
                type="button"
                disabled={minting}
                onClick={() => void createCounterOrder()}
                className="arche-mono arche-btn-primary flex h-[44px] w-full cursor-pointer items-center justify-center gap-[8px] bg-black text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {minting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating QR…</span>
                  </>
                ) : (
                  <span>Update QR Code</span>
                )}
              </button>
            </div>
          </Panel>

          {/* Right: Live Checkout QR / Emerald Confirmation */}
          <Panel
            className="lg:col-span-7"
            eyebrow="2 · Checkout"
            title={isPaid ? "Payment Received" : "Scan to Pay"}
            aside={
              activeInvoice && (
                <Badge tone={isPaid ? "emerald" : "live"}>
                  {isPaid ? "Paid · Earning" : `Order #${activeInvoice.invoiceId}`}
                </Badge>
              )
            }
          >
            {isPaid ? (
              <div className="flex flex-1 flex-col items-center justify-center bg-[#059669] px-[24px] py-[40px] text-center text-white">
                <CheckCircle2 className="animate-emerald-ring h-[56px] w-[56px] rounded-full text-white" />
                <h3 className="mt-[16px] font-serif text-[46px] leading-[46px] text-white">
                  {displayAmount}
                </h3>
                <p className="arche-mono mt-[10px] text-[13px] font-medium tracking-[0.04em] text-white/90 uppercase">
                  Confirmed · Earning ~{(statusData?.apy ?? 4.8).toFixed(1)}% Yield Automatically
                </p>

                <div className="mt-[28px] flex flex-wrap items-center justify-center gap-[12px]">
                  {(statusData?.explorerUrl || activeInvoice?.explorerUrl) && (
                    <a
                      href={(statusData?.explorerUrl || activeInvoice?.explorerUrl) ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="arche-mono inline-flex h-[40px] items-center gap-[6px] border border-white/50 bg-white/10 px-[16px] text-[12px] font-semibold text-white hover:bg-white/20"
                    >
                      <span>View Receipt</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleNewSale()}
                    className="arche-mono h-[40px] cursor-pointer bg-white px-[18px] text-[12px] font-semibold text-[#047857] hover:bg-white/90"
                  >
                    New Sale →
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-between gap-[20px]">
                <div className="text-center">
                  <p className="font-serif text-[48px] leading-[48px] text-black">
                    {displayAmount}
                  </p>
                </div>

                {/* Big Crisp QR */}
                <div className="relative bg-white p-[20px]">
                  <Square className="pointer-events-none" />
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt="POS Payment QR Code"
                      width={232}
                      height={232}
                      className="relative h-[232px] w-[232px]"
                    />
                  ) : (
                    <div className="h-[232px] w-[232px] animate-pulse bg-arche-bg" />
                  )}
                </div>

                {activeInvoice && (
                  <div className="flex items-center gap-[10px]">
                    <span className="arche-mono text-[12px] text-app-muted">
                      {truncateAddress(activeInvoice.wAddress, 10, 8)}
                    </span>
                    <CopyButton value={activeInvoice.wAddress} label="Copy" />
                  </div>
                )}

                {payError && (
                  <p className="arche-mono w-full border border-app-alert bg-app-alert/8 px-[12px] py-[8px] text-center text-[12px] text-app-alert">
                    {payError}
                  </p>
                )}

                <div className="grid w-full grid-cols-1 gap-[10px] sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={demoPaying || !activeInvoice}
                    onClick={() => void handleDemoPay()}
                    className="arche-mono arche-btn-primary flex h-[44px] cursor-pointer items-center justify-center gap-[8px] bg-black px-[14px] text-[12.5px] font-semibold text-white disabled:opacity-50"
                  >
                    {demoPaying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Paying (~5s)…</span>
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4" />
                        <span>Demo Pay (5s)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={walletPaying || !activeInvoice}
                    onClick={() => void handleWalletPay()}
                    className="arche-mono flex h-[44px] cursor-pointer items-center justify-center gap-[8px] border border-dashed border-arche-line bg-white px-[14px] text-[12.5px] font-semibold text-black hover:border-arche-accent hover:text-arche-accent disabled:opacity-50"
                  >
                    {walletPaying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Confirming…</span>
                      </>
                    ) : (
                      <>
                        <Wallet className="h-4 w-4 text-arche-accent" />
                        <span>Pay with Wallet</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </Panel>
        </div>
      ) : (
        /* Clean Visual Mini Counter Display (ESP32 Hardware Preview) */
        <div className="space-y-[20px]">
          <Panel
            eyebrow="Countertop Hardware Preview"
            title="ESP32 Mini QR Display"
            aside={
              <button
                type="button"
                disabled={demoPaying || isPaid || !activeInvoice}
                onClick={() => void handleDemoPay()}
                className="arche-mono arche-btn-primary inline-flex h-[36px] cursor-pointer items-center gap-[7px] bg-black px-[14px] text-[12px] font-semibold text-white disabled:opacity-50"
              >
                {demoPaying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Paying…</span>
                  </>
                ) : isPaid ? (
                  <span>Paid ✓</span>
                ) : (
                  <>
                    <Zap className="h-3.5 w-3.5" />
                    <span>Demo Pay (5s)</span>
                  </>
                )}
              </button>
            }
          >
            <div className="grid grid-cols-1 items-center gap-[28px] lg:grid-cols-12">
              {/* Realistic Matte Hardware Mockup */}
              <div className="flex justify-center lg:col-span-6">
                <div className="w-[300px] border-2 border-black bg-[#111111] p-[18px] shadow-xl">
                  <div className="mb-[10px] flex items-center justify-between text-[10px] text-white/60">
                    <span className="arche-mono">MUXFLOW MINI · 2.9&quot;</span>
                    <span className="inline-flex items-center gap-[4px]">
                      <Wifi className="h-3 w-3 text-[#34d399]" />
                      <span>ONLINE</span>
                    </span>
                  </div>

                  {/* Live E-Ink / OLED Screen */}
                  <div
                    className={`flex min-h-[270px] flex-col items-center justify-center p-[16px] text-center transition-colors duration-300 ${
                      isPaid ? "bg-[#059669] text-white" : "bg-[#f8f9f5] text-black"
                    }`}
                  >
                    {isPaid ? (
                      <>
                        <CheckCircle2 className="h-[44px] w-[44px]" />
                        <p className="mt-[10px] font-serif text-[32px] leading-[32px]">
                          PAID ✓
                        </p>
                        <p className="arche-mono mt-[6px] text-[13px] font-semibold">
                          {displayAmount}
                        </p>
                        <p className="arche-mono mt-[4px] text-[10px] tracking-[0.06em] uppercase opacity-90">
                          Earning Yield
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="arche-mono text-[10px] font-semibold tracking-[0.08em] uppercase opacity-60">
                          Budi Coffee · #{activeInvoice?.invoiceId ?? "—"}
                        </p>
                        <p className="mt-[4px] font-serif text-[28px] leading-[28px]">
                          {displayAmount}
                        </p>
                        {qrDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={qrDataUrl}
                            alt="ESP32 QR"
                            width={156}
                            height={156}
                            className="mt-[10px] h-[156px] w-[156px] border border-black/15 bg-white p-[4px]"
                          />
                        )}
                        <p className="arche-mono mt-[8px] text-[10px] opacity-70">
                          Scan to pay · Auto-confirms in ~5s
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Clean Simple Explanation + Collapsible Hardware Code */}
              <div className="space-y-[16px] lg:col-span-6">
                <div className="space-y-[10px]">
                  <p className="font-serif text-[30px] leading-[34px] text-black">
                    Instant counter confirmation.
                  </p>
                  <p className="arche-mono text-[13px] leading-[20px] text-app-muted">
                    Place a small Wi-Fi display on the counter. When a customer scans and pays, the
                    screen flips green in about 5 seconds—no phone or manual check needed.
                  </p>
                </div>

                {isPaid && (
                  <button
                    type="button"
                    onClick={() => void handleNewSale()}
                    className="arche-mono inline-flex h-[38px] cursor-pointer items-center border border-dashed border-arche-line bg-white px-[14px] text-[12px] font-semibold text-black hover:border-arche-accent hover:text-arche-accent"
                  >
                    Start Next Order →
                  </button>
                )}

                {/* Collapsible Developer Hardware Details */}
                <div className="border-t border-dashed border-arche-line pt-[14px]">
                  <button
                    type="button"
                    onClick={() => setShowHardwareCode((v) => !v)}
                    className="arche-mono inline-flex cursor-pointer items-center gap-[6px] text-[12px] font-medium text-arche-accent hover:underline"
                  >
                    <span>{showHardwareCode ? "Hide hardware code" : "Show hardware code (ESP32)"}</span>
                    {showHardwareCode ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {showHardwareCode && (
                    <div className="mt-[12px] space-y-[10px]">
                      <div className="bg-[#111111] p-[12px] text-white">
                        <div className="mb-[6px] flex items-center justify-between text-[10px] text-white/60">
                          <span className="arche-mono uppercase">
                            Live JSON ({esp32CompactJson.length} bytes)
                          </span>
                          <CopyButton value={esp32CompactJson} variant="dark" label="Copy" />
                        </div>
                        <pre className="arche-mono overflow-x-auto text-[11px] text-[#34d399]">
                          {esp32CompactJson}
                        </pre>
                      </div>
                      <div className="bg-[#111111] p-[12px] text-white">
                        <div className="mb-[6px] flex items-center justify-between text-[10px] text-white/60">
                          <span className="arche-mono uppercase">ESP32 Arduino C++</span>
                          <CopyButton value={esp32Snippet} variant="dark" label="Copy" />
                        </div>
                        <pre className="arche-mono overflow-x-auto text-[11px] leading-[16px] text-white/85">
                          {esp32Snippet}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
