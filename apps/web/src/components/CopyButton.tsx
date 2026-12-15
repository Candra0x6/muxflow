"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  variant?: "light" | "dark";
}

export function CopyButton({
  value,
  label,
  className = "",
  variant = "light",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  const baseStyles =
    variant === "dark"
      ? copied
        ? "border-[#059669] bg-[#059669]/20 text-emerald-300"
        : "border-dashed border-white/30 bg-white/5 text-white/80 hover:border-white hover:bg-white/10 hover:text-white"
      : copied
        ? "border-arche-accent bg-arche-accent text-white"
        : "border-dashed border-arche-line bg-arche-bg text-black/75 hover:border-arche-accent hover:text-arche-accent";

  return (
    <button
      type="button"
      onClick={(e) => void handleCopy(e)}
      className={`arche-mono app-focus inline-flex h-[26px] shrink-0 cursor-pointer items-center gap-[6px] border px-[8px] text-[11px] leading-none font-medium tracking-[0.02em] whitespace-nowrap transition-colors ${baseStyles} ${className}`}
      title="Copy to clipboard"
      aria-label={label ? `Copy ${label}` : "Copy to clipboard"}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 shrink-0" />
          <span>COPIED</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3 shrink-0" />
          {label && <span>{label}</span>}
        </>
      )}
    </button>
  );
}
