"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { CheckCircle2, Layers, ShieldCheck } from "lucide-react";
import { encodeInvoiceAddress } from "@muxflow/w-compat/strkey";
import { TESTNET_CONFIG, truncateAddress } from "@/lib/config";
import { ActionButton, Badge } from "@/components/app/ui";
import { Button } from "@/components/arche/primitives/Button";
import { Square } from "@/components/arche/primitives/Square";
import { YieldBadge } from "./YieldBadge";
import { CopyButton } from "./CopyButton";

export function StandeeCard() {
  const searchParams = useSearchParams();
  const invoiceId = searchParams.get("invoiceId") || "1042";
  const amount = searchParams.get("amount") || "25.00";
  const asset = searchParams.get("asset") || "XLM";
  const buyer = searchParams.get("buyer") || "Counter Payment";
  const requestedAdapter = searchParams.get("adapter");

  const adapterKind =
    requestedAdapter === "mock_vault_fallback" || asset === "EURC" || asset === "USDT0"
      ? "mock_vault_fallback"
      : "blend_v2_live";

  const treasuryId = TESTNET_CONFIG.contracts.muxflowTreasuryId;
  let wAddress = "";
  try {
    wAddress = encodeInvoiceAddress(treasuryId, BigInt(invoiceId));
  } catch {
    wAddress = encodeInvoiceAddress(treasuryId, 1042n);
  }

  const [qrUrl, setQrUrl] = useState<string>("");

  useEffect(() => {
    void QRCode.toDataURL(wAddress, {
      errorCorrectionLevel: "H",
      margin: 2,
      width: 420,
      color: { dark: "#000000", light: "#FFFFFF" },
    }).then(setQrUrl);
  }, [wAddress]);

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center px-[12px] py-[24px]">
      {/* Screen-only Print Controls (hidden when printing) */}
      <div className="print-hide mb-[24px] flex flex-wrap items-center justify-center gap-[10px]">
        <Button
          label="← Back to POS"
          hoverLabel="POS Terminal"
          href="/pos"
          variant="secondarySmall"
        />
        <ActionButton
          label="Print A6 Standee"
          hoverLabel="Open Print Dialog"
          tone="primary"
          size="small"
          onClick={() => window.print()}
        />
        <CopyButton value={wAddress} label="Copy Full W…" />
      </div>

      {/* Crisp Arche Blueprint Printable A6 Counter Standee Card */}
      <article className="standee-card relative w-full max-w-[404px] bg-white p-[24px] text-black">
        <Square className="pointer-events-none" />

        {/* Top Blueprint Accent Rule */}
        <div className="mb-[18px] h-[3px] w-full bg-arche-accent" />

        {/* Merchant Header */}
        <header className="relative border-b border-dashed border-arche-line pb-[16px]">
          <div className="flex items-center justify-between gap-[8px]">
            <div className="arche-mono flex items-center gap-[8px] text-[11px] font-semibold tracking-[0.06em] text-arche-accent uppercase">
              <span className="inline-flex h-[20px] w-[20px] items-center justify-center bg-black text-[11px] font-bold text-white">
                M
              </span>
              <span>MuxFlow · CAP-84</span>
            </div>
            <Badge tone="neutral">Protocol 30</Badge>
          </div>

          <h1 className="mt-[12px] font-serif text-[34px] leading-[34px] tracking-[-0.6px] text-black">
            {TESTNET_CONFIG.merchant.name}
          </h1>
          <p className="arche-mono mt-[6px] text-[11px] text-app-muted">
            {TESTNET_CONFIG.merchant.location} · Instant Settlement &amp; Auto-Yield
          </p>
        </header>

        {/* Center Scannable QR & Invoice Amount */}
        <div className="relative flex flex-col items-center py-[22px] text-center">
          <div className="arche-mono flex items-center gap-[8px] text-[11px] font-medium tracking-[0.05em] text-app-muted uppercase">
            <span className="font-semibold text-black tabular-nums">Invoice #{invoiceId}</span>
            <span>·</span>
            <span className="max-w-[180px] truncate">{buyer}</span>
          </div>

          <div className="arche-mono app-num mt-[8px] text-[36px] leading-[38px] font-semibold text-black">
            {amount} <span className="text-arche-accent">{asset}</span>
          </div>

          <div className="mt-[10px]">
            <YieldBadge adapter={adapterKind} />
          </div>

          {/* High-Contrast QR Frame */}
          <div className="mt-[18px] border-2 border-black bg-white p-[12px]">
            {qrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrUrl}
                alt={`CAP-84 W Address QR for Invoice #${invoiceId}`}
                className="h-[220px] w-[220px]"
              />
            ) : (
              <div className="arche-mono flex h-[220px] w-[220px] items-center justify-center text-[12px] text-app-faint">
                Rendering QR…
              </div>
            )}
          </div>

          <div className="arche-mono mt-[12px] flex items-center gap-[6px] text-[11px] font-medium text-[#047857]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
            <span>Scan with any Stellar CAP-84 wallet · Zero Memo</span>
          </div>

          {/* Full 69-char W... Address Box */}
          <div className="mt-[16px] w-full border border-dashed border-arche-line bg-arche-bg p-[12px] text-left">
            <div className="arche-mono flex items-center justify-between text-[10px] font-semibold tracking-[0.05em] text-app-faint uppercase">
              <span>CAP-84 Muxed Address (W…)</span>
              <span className="text-arche-accent">0xb0 · ID #{invoiceId}</span>
            </div>
            <div className="arche-mono mt-[6px] text-[10px] leading-[15px] break-all text-black">
              {wAddress}
            </div>
          </div>
        </div>

        {/* Footer Contract & Auto-Yield Proof */}
        <footer className="arche-mono relative flex items-center justify-between gap-[8px] border-t border-dashed border-arche-line pt-[14px] text-[10px] text-app-muted">
          <span className="inline-flex items-center gap-[5px]">
            <ShieldCheck className="h-3 w-3 text-arche-accent" />
            Base C… {truncateAddress(treasuryId, 6, 5)}
          </span>
          <span className="inline-flex items-center gap-[5px] font-semibold text-black">
            <Layers className="h-3 w-3 text-arche-accent" />
            {adapterKind === "blend_v2_live" ? "Blend v2.1 Auto-Yield" : "MockVault Fallback"}
          </span>
        </footer>
      </article>

      {/* Screen-only helper caption */}
      <p className="print-hide arche-mono mt-[16px] text-center text-[11px] text-app-faint">
        Formatted for A6 Portrait (105 × 148 mm) laminated counter standees.
      </p>
    </div>
  );
}
