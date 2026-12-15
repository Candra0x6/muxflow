"use client";

import React from "react";
import { Badge } from "@/components/app/ui/Badge";

export interface YieldBadgeProps {
  adapter: "blend_v2_live" | "mock_vault_fallback" | "none" | string;
  compact?: boolean;
  className?: string;
}

export function YieldBadge({ adapter, compact = false, className = "" }: YieldBadgeProps) {
  if (adapter === "blend_v2_live" || adapter === "blend_v2") {
    return (
      <Badge tone="live" className={className}>
        {compact ? "LIVE BLEND V2" : "[LIVE BLEND V2]"}
      </Badge>
    );
  }

  if (adapter === "mock_vault_fallback" || adapter === "mock_vault") {
    return (
      <Badge tone="expired" className={className}>
        {compact ? "MOCK VAULT" : "[MOCK VAULT — TESTNET FALLBACK]"}
      </Badge>
    );
  }

  return (
    <Badge tone="neutral" className={className}>
      IDLE TREASURY
    </Badge>
  );
}
