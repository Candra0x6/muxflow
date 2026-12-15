import type { ReactNode } from "react";
import { accountExplorerUrl, contractExplorerUrl, truncateAddress, txExplorerUrl } from "@/lib/config";

export function TxLink({ hash, label, className = "" }: { hash: string; label?: ReactNode; className?: string }) {
  return (
    <a
      href={txExplorerUrl(hash)}
      target="_blank"
      rel="noreferrer"
      className={`arche-mono app-link text-[12px] whitespace-nowrap ${className}`}
    >
      {label ?? `${hash.slice(0, 8)}…${hash.slice(-4)}`}
      <span aria-hidden> ↗</span>
      <span className="sr-only"> (opens Stellar Expert Testnet)</span>
    </a>
  );
}

export function AddressLink({
  address,
  kind,
  children,
  className = "",
}: {
  address: string;
  kind?: "contract" | "account";
  children?: ReactNode;
  className?: string;
}) {
  const isContract = kind === "contract" || (!kind && (address.startsWith("C") || address.startsWith("W")));
  const href = isContract ? contractExplorerUrl(address) : accountExplorerUrl(address);
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`arche-mono app-link whitespace-nowrap ${className}`}
    >
      {children ?? truncateAddress(address, 6, 6)}
      <span aria-hidden> ↗</span>
      <span className="sr-only"> (opens Stellar Expert Testnet)</span>
    </a>
  );
}
