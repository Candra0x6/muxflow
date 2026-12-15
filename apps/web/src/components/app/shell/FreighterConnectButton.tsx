"use client";

import { useEffect, useId, useRef, useState } from "react";
import { accountExplorerUrl, truncateAddress } from "@/lib/config";
import { useWallet } from "@/components/WalletProvider";
import { Square } from "@/components/arche/primitives/Square";
import { ActionButton } from "@/components/app/ui/ActionButton";

const MENU_ITEM =
  "arche-eyebrow arche-dim flex w-full cursor-pointer items-center whitespace-nowrap px-[14px] py-[8px] text-left text-[13px]! text-black";

export function FreighterConnectButton({ className = "" }: { className?: string }) {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const address = wallet.publicKey ?? undefined;

  async function copyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 900);
    } catch {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className={`relative flex flex-col items-end ${className}`}>
      {wallet.connected && address ? (
        <ActionButton
          size="xs"
          tone={wallet.isTestnet ? "secondary" : "accent"}
          label={wallet.isTestnet ? truncateAddress(address, 4, 4) : "Switch to Testnet"}
          hoverLabel={wallet.isTestnet ? "Wallet menu" : truncateAddress(address, 4, 4)}
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((v) => !v)}
        />
      ) : (
        <ActionButton
          size="xs"
          tone="primary"
          label={wallet.connecting ? "Connecting…" : "Connect Freighter"}
          hoverLabel={wallet.connecting ? "Check Freighter…" : "Stellar Testnet"}
          disabled={wallet.connecting}
          onClick={() => void wallet.connect()}
        />
      )}

      {open && wallet.connected && address && (
        <div
          id={menuId}
          className="arche-shadow-process absolute top-[calc(100%+8px)] right-0 z-50 min-w-[230px] bg-arche-bg py-[6px]"
        >
          <Square className="pointer-events-none" />
          <p className="arche-mono px-[14px] pt-[4px] pb-[8px] text-[11px] leading-[16px] text-app-muted">
            {truncateAddress(address, 6, 5)} · {wallet.isTestnet ? "Testnet P30" : wallet.network ?? "Wrong Network"}
          </p>
          <button type="button" className={MENU_ITEM} onClick={() => void copyAddress()}>
            {copied ? "Copied G… address" : "Copy address"}
          </button>
          <a
            className={MENU_ITEM}
            href={accountExplorerUrl(address)}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
          >
            View on Stellar Expert ↗
          </a>
          <button
            type="button"
            className={`${MENU_ITEM} text-arche-accent!`}
            onClick={() => {
              setOpen(false);
              wallet.disconnect();
            }}
          >
            Disconnect
          </button>
        </div>
      )}

      {wallet.error && !open && (
        <div
          role="status"
          className="arche-mono arche-shadow-process absolute top-[calc(100%+8px)] right-0 z-50 w-[260px] border border-dashed border-app-alert bg-arche-bg px-[12px] py-[8px] text-[11px] leading-[16px] text-app-alert"
        >
          <div className="flex items-start justify-between gap-[8px]">
            <span>{wallet.error}</span>
            <button
              type="button"
              onClick={wallet.clearError}
              className="shrink-0 cursor-pointer font-semibold text-black hover:text-arche-accent"
              aria-label="Dismiss wallet message"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
