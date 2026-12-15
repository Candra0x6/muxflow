"use client";

import Link from "next/link";
import { TESTNET_CONFIG, truncateAddress } from "@/lib/config";
import { AddressLink } from "@/components/app/ui/TxLink";

export function AppFooter({ onToggleWorkbench }: { onToggleWorkbench?: () => void }) {
  return (
    <footer className="print-hide mx-auto w-full max-w-[1440px] px-[28px] pb-[52px] phone:px-[14px]">
      <div className="arche-mono flex flex-wrap items-center justify-between gap-x-[24px] gap-y-[10px] border-t border-dashed border-arche-line py-[18px] text-[12px] text-app-muted">
        <div className="flex flex-wrap items-center gap-x-[20px] gap-y-[6px]">
          <span className="font-semibold text-black">MUXFLOW · PROTOCOL 30 CAP-84 · TESTNET</span>
          <AddressLink address={TESTNET_CONFIG.contracts.muxflowTreasuryId} kind="contract">
            Treasury ({truncateAddress(TESTNET_CONFIG.contracts.muxflowTreasuryId, 4, 4)})
          </AddressLink>
          <AddressLink address={TESTNET_CONFIG.contracts.blendPoolId} kind="contract">
            Blend V2 Pool
          </AddressLink>
          <AddressLink address={TESTNET_CONFIG.contracts.mockYieldVaultId} kind="contract">
            MockYieldVault
          </AddressLink>
        </div>

        <div className="flex items-center gap-[16px]">
          <Link href="/" className="app-link text-black/70">
            Landing
          </Link>
          <Link href="/developers/docs" className="app-link text-black/70">
            API Docs
          </Link>
          {onToggleWorkbench && (
            <button
              type="button"
              onClick={onToggleWorkbench}
              className="app-link cursor-pointer text-arche-accent"
            >
              Workbench (~)
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
