"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Code2,
  CornerDownLeft,
  FileText,
  Home,
  KeyRound,
  Landmark,
  Plus,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Terminal,
  Webhook,
  X,
} from "lucide-react";
import { decodeInvoiceAddress, validateStellarAddress } from "@muxflow/w-compat";
import { truncateAddress } from "@/lib/config";
import { Cross, Square } from "@/components/arche/primitives/Square";
import { Badge, type BadgeTone } from "@/components/app/ui/Badge";

export interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  onOpenWorkbench?: () => void;
}

interface SearchItem {
  id: string;
  section: "Smart Match" | "Business" | "Developers" | "API Docs" | "Quick Actions";
  label: string;
  description: string;
  href?: string;
  action?: () => void;
  keywords: string[];
  badge?: string;
  badgeTone?: BadgeTone;
  icon: React.ComponentType<{ className?: string }>;
}

const STATIC_ITEMS: SearchItem[] = [
  // Business
  {
    id: "biz-dashboard",
    section: "Business",
    label: "Dashboard",
    description: "Treasury overview, KPIs, and recent settled export invoices",
    href: "/dashboard",
    keywords: ["home", "dashboard", "treasury", "overview", "kpi", "budi"],
    badge: "Business",
    badgeTone: "neutral",
    icon: Home,
  },
  {
    id: "biz-balances",
    section: "Business",
    label: "Balances & Yield",
    description: "Blend v2.1 live bXLM collateral, MockVault positions, and yield withdrawals",
    href: "/balances",
    keywords: ["balances", "yield", "blend", "bxlm", "withdraw", "vault", "usdc", "xlm", "eurc", "usdt0"],
    badge: "Blend V2",
    badgeTone: "live",
    icon: Landmark,
  },
  {
    id: "biz-invoices",
    section: "Business",
    label: "Invoices",
    description: "Mint zero-rent W… invoice addresses, track status, and export ERP CSV",
    href: "/invoices",
    keywords: ["invoices", "payments", "billing", "ar", "w address", "csv", "create"],
    icon: FileText,
  },
  {
    id: "biz-pos",
    section: "Business",
    label: "POS Terminal",
    description: "Counter Tablet POS, ESP32 OLED/E-Ink simulator, and 5s emerald confirmation",
    href: "/pos",
    keywords: ["pos", "terminal", "cashier", "qr", "esp32", "oled", "e-ink", "hardware"],
    icon: QrCode,
  },
  {
    id: "biz-standee",
    section: "Business",
    label: "Printable A6 Counter Standee",
    description: "Print-ready counter QR standee card for Budi Specialty Coffee",
    href: "/pos/standee",
    keywords: ["standee", "print", "a6", "qr", "counter"],
    icon: Printer,
  },

  // Developers
  {
    id: "dev-overview",
    section: "Developers",
    label: "Developers Overview",
    description: "SDK quickstart, live Protocol 30 RPC health, and integration metrics",
    href: "/developers",
    keywords: ["developers", "quickstart", "sdk", "protocol 30", "cap-84", "cli"],
    badge: "Core SDK",
    badgeTone: "accent",
    icon: Code2,
  },
  {
    id: "dev-contracts",
    section: "Developers",
    label: "Contracts & Keys",
    description: "Single MuxFlowTreasury C… registry, batch W… simulator, and HMAC secret",
    href: "/developers/contracts",
    keywords: ["contracts", "keys", "api keys", "treasury", "batch", "mint", "secret", "whsec"],
    icon: KeyRound,
  },
  {
    id: "dev-webhooks",
    section: "Developers",
    label: "Webhooks",
    description: "Signed HMAC-SHA256 ERP deliveries (Jurnal, Xero, QuickBooks) & tamper tests",
    href: "/developers/webhooks",
    keywords: ["webhooks", "hmac", "erp", "jurnal", "xero", "quickbooks", "signature"],
    icon: Webhook,
  },
  {
    id: "dev-events",
    section: "Developers",
    label: "Events & Indexer",
    description: "Live Soroban RPC CAP-84 getEvents stream with decoded to_muxed_id",
    href: "/developers/events",
    keywords: ["events", "indexer", "logs", "rpc", "to_muxed_id", "sac", "transfer"],
    icon: Activity,
  },
  {
    id: "dev-wcompat",
    section: "Developers",
    label: "W-Compat Lab",
    description: "Inspect W…/C…/M…/G… StrKey bytes, CRC16 checksum, and wallet matrix",
    href: "/developers/w-compat",
    keywords: ["w-compat", "compat", "strkey", "0xb0", "crc16", "wallet", "probe", "decode", "encode"],
    icon: ShieldCheck,
  },
  {
    id: "dev-docs",
    section: "Developers",
    label: "Interactive API Docs",
    description: "3-column REST API, @muxflow/w-compat SDK, Soroban ABI, and ESP32 C++ docs",
    href: "/developers/docs",
    keywords: ["docs", "api", "documentation", "reference", "curl", "rust", "esp32", "try it"],
    badge: "3-Col Docs",
    badgeTone: "solid",
    icon: BookOpen,
  },

  // API Docs deep links
  {
    id: "doc-treasury",
    section: "API Docs",
    label: "GET /api/treasury",
    description: "Live Soroban treasury summary, Blend V2 bXLM collateral, and asset routes",
    href: "/developers/docs#api-treasury",
    keywords: ["get", "/api/treasury", "blend", "collateral", "api"],
    badge: "GET",
    badgeTone: "live",
    icon: BookOpen,
  },
  {
    id: "doc-invoices",
    section: "API Docs",
    label: "GET / POST /api/invoices",
    description: "List invoices or mint deterministic zero-rent CAP-84 W… invoice addresses",
    href: "/developers/docs#api-invoices",
    keywords: ["post", "get", "/api/invoices", "mint", "api"],
    badge: "POST",
    badgeTone: "accent",
    icon: BookOpen,
  },
  {
    id: "doc-pos-status",
    section: "API Docs",
    label: "GET /api/pos/status/:id",
    description: "Ultra-compact ~120-byte JSON polling endpoint for ESP32 OLED/E-Ink devices",
    href: "/developers/docs#api-pos-status",
    keywords: ["get", "/api/pos/status", "esp32", "120", "polling", "hardware"],
    badge: "GET",
    badgeTone: "live",
    icon: BookOpen,
  },
  {
    id: "doc-reconciler",
    section: "API Docs",
    label: "GET /api/reconciler",
    description: "Decoded Soroban CAP-84 to_muxed_id SAC transfers & reconcile events",
    href: "/developers/docs#api-reconciler",
    keywords: ["get", "/api/reconciler", "events", "indexer", "to_muxed_id"],
    badge: "GET",
    badgeTone: "live",
    icon: BookOpen,
  },
  {
    id: "doc-webhooks",
    section: "API Docs",
    label: "GET / POST /api/webhooks",
    description: "Inspect ERP webhook deliveries, sign test payloads, or verify HMAC-SHA256",
    href: "/developers/docs#api-webhooks",
    keywords: ["post", "/api/webhooks", "hmac", "verify", "sign"],
    badge: "POST",
    badgeTone: "accent",
    icon: BookOpen,
  },
  {
    id: "doc-sdk",
    section: "API Docs",
    label: "@muxflow/w-compat SDK Reference",
    description: "encodeInvoiceAddress, decodeInvoiceAddress, parseSacTransferEvent, verifyWebhookSignature",
    href: "/developers/docs#sdk-w-compat",
    keywords: ["sdk", "npm", "encodeInvoiceAddress", "decodeInvoiceAddress", "parseSacTransferEvent"],
    badge: "SDK",
    badgeTone: "neutral",
    icon: Code2,
  },

  // Quick Actions
  {
    id: "act-new-invoice",
    section: "Quick Actions",
    label: "Create New Invoice (W…)",
    description: "Open invoice creation modal to mint a deterministic CAP-84 W… address",
    href: "/invoices?new=1",
    keywords: ["new", "create", "mint", "invoice"],
    icon: Plus,
  },
  {
    id: "act-landing",
    section: "Quick Actions",
    label: "MuxFlow Editorial Landing Page",
    description: "Return to the Protocol 30 CAP-84 architecture overview at /",
    href: "/",
    keywords: ["landing", "marketing", "intro", "overview"],
    icon: Home,
  },
];

export function CommandSearchModal({
  open,
  onClose,
  onOpenWorkbench,
}: CommandSearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const items = useMemo<SearchItem[]>(() => {
    const trimmed = query.trim();
    const smartMatches: SearchItem[] = [];

    // 1. Detect pasted Stellar StrKey (W..., C..., M..., G...)
    if (/^[WCMG][A-Z2-7]{18,}$/i.test(trimmed)) {
      const normalized = trimmed.toUpperCase();
      const report = validateStellarAddress(normalized);
      let decodedInvoiceId: string | null = null;
      if (report.valid && report.kind === "muxed_contract") {
        try {
          const decoded = decodeInvoiceAddress(normalized);
          decodedInvoiceId = decoded.invoiceId.toString();
        } catch {
          decodedInvoiceId = null;
        }
      }

      smartMatches.push({
        id: "smart-addr-inspect",
        section: "Smart Match",
        label: `Inspect ${truncateAddress(normalized, 8, 6)} in W-Compat Lab`,
        description: report.valid
          ? decodedInvoiceId !== null
            ? `Valid CAP-84 W… muxed contract · Decoded to_muxed_id = #${decodedInvoiceId}`
            : `Valid Stellar ${report.kind.replace("_", " ")} (version 0x${(report.versionByte ?? 0).toString(16)})`
          : `Inspect StrKey diagnostic (${report.error ?? "invalid checksum or format"})`,
        href: `/developers/w-compat?addr=${encodeURIComponent(normalized)}`,
        keywords: [],
        badge: report.valid ? (report.kind === "muxed_contract" ? "CAP-84 W…" : "VALID") : "CHECK",
        badgeTone: report.valid ? "live" : "expired",
        icon: ShieldCheck,
      });

      if (decodedInvoiceId !== null) {
        smartMatches.push({
          id: "smart-addr-invoice",
          section: "Smart Match",
          label: `Open Decoded Invoice #${decodedInvoiceId}`,
          description: `Jump to Invoice #${decodedInvoiceId} detail drawer & settlement timeline`,
          href: `/invoices?id=${encodeURIComponent(decodedInvoiceId)}`,
          keywords: [],
          badge: `#${decodedInvoiceId}`,
          badgeTone: "accent",
          icon: FileText,
        });
      }
    }

    // 2. Detect numeric Invoice ID
    if (/^\d{1,20}$/.test(trimmed)) {
      smartMatches.push(
        {
          id: `smart-inv-${trimmed}`,
          section: "Smart Match",
          label: `Open Invoice #${trimmed}`,
          description: `Inspect W… address, settlement status, and ERP webhook for Invoice #${trimmed}`,
          href: `/invoices?id=${encodeURIComponent(trimmed)}`,
          keywords: [],
          badge: "Invoice",
          badgeTone: "accent",
          icon: FileText,
        },
        {
          id: `smart-pos-${trimmed}`,
          section: "Smart Match",
          label: `Load Invoice #${trimmed} in POS Terminal`,
          description: `Display counter QR & ESP32 OLED preview for Invoice #${trimmed}`,
          href: `/pos?id=${encodeURIComponent(trimmed)}`,
          keywords: [],
          badge: "POS",
          badgeTone: "live",
          icon: QrCode,
        },
      );
    }

    const baseList: SearchItem[] = [
      ...STATIC_ITEMS,
      ...(onOpenWorkbench
        ? [
            {
              id: "act-workbench",
              section: "Quick Actions" as const,
              label: "Toggle Developer Workbench Drawer",
              description: "Open live CAP-84 events, webhooks, W… inspector, and CLI shell (~)",
              action: () => {
                onOpenWorkbench();
              },
              keywords: ["workbench", "drawer", "terminal", "cli", "events", "console"],
              badge: "~",
              badgeTone: "neutral" as const,
              icon: Terminal,
            },
          ]
        : []),
    ];

    if (!trimmed) {
      return baseList;
    }

    const lower = trimmed.toLowerCase();
    const filtered = baseList.filter((item) => {
      return (
        item.label.toLowerCase().includes(lower) ||
        item.description.toLowerCase().includes(lower) ||
        item.section.toLowerCase().includes(lower) ||
        item.keywords.some((kw) => kw.includes(lower))
      );
    });

    return [...smartMatches, ...filtered];
  }, [query, onOpenWorkbench]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function executeItem(item: SearchItem | undefined) {
    if (!item) return;
    onClose();
    if (item.action) {
      item.action();
    } else if (item.href) {
      router.push(item.href);
    }
  }

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length === 0 ? 0 : (prev - 1 + items.length) % items.length));
        return;
      }
      if (e.key === "Enter") {
        if (items.length > 0) {
          e.preventDefault();
          executeItem(items[activeIndex] ?? items[0]);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  const sections: Array<{
    title: SearchItem["section"];
    entries: Array<{ item: SearchItem; flatIndex: number }>;
  }> = [];
  const sectionMap = new Map<
    SearchItem["section"],
    Array<{ item: SearchItem; flatIndex: number }>
  >();

  items.forEach((item, flatIndex) => {
    let bucket = sectionMap.get(item.section);
    if (!bucket) {
      bucket = [];
      sectionMap.set(item.section, bucket);
      sections.push({ title: item.section, entries: bucket });
    }
    bucket.push({ item, flatIndex });
  });

  return (
    <div
      className="print-hide fixed inset-0 z-[70] flex items-start justify-center bg-black/35 px-[16px] pt-[10vh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Search MuxFlow command palette"
      onClick={onClose}
    >
      <div
        className="arche-shadow-process relative w-full max-w-[640px] bg-arche-bg"
        onClick={(e) => e.stopPropagation()}
      >
        <Square className="pointer-events-none z-10" />

        {/* Command Title Bar */}
        <div className="flex items-center justify-between border-b border-dashed border-arche-line px-[18px] py-[10px]">
          <div className="flex items-center gap-[8px]">
            <Cross />
            <span className="font-serif text-[22px] leading-none text-black">Command Palette</span>
          </div>
          <span className="arche-mono text-[11px] text-app-faint uppercase">
            Routes · API Docs · W… Decoder
          </span>
        </div>

        {/* Search Input */}
        <div className="flex items-center gap-[12px] border-b border-dashed border-arche-line bg-white px-[18px] py-[12px]">
          <Search className="h-4 w-4 shrink-0 text-arche-accent" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search routes, API docs, paste a W…/C…/G… address, or enter an Invoice #…"
            className="arche-mono flex-1 bg-transparent text-[13px] text-black placeholder:text-black/40 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="cursor-pointer p-1 text-black/50 hover:text-arche-accent"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="arche-mono hidden border border-dashed border-arche-line bg-arche-bg px-[6px] py-[2px] text-[10px] font-medium text-app-faint sm:inline-flex">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[380px] overflow-y-auto p-[10px]">
          {sections.length === 0 ? (
            <div className="px-[16px] py-[36px] text-center">
              <p className="font-serif text-[26px] leading-tight text-black">No matching results</p>
              <p className="arche-mono mt-[6px] text-[12px] text-app-muted">
                Try &ldquo;Blend&rdquo;, &ldquo;webhooks&rdquo;, an invoice ID like{" "}
                <span className="text-black">1001</span>, or paste a Stellar{" "}
                <span className="text-arche-accent">W…</span> address.
              </p>
            </div>
          ) : (
            sections.map((group) => (
              <div key={group.title} className="mb-[10px] last:mb-0">
                <div className="arche-mono flex items-center gap-[6px] px-[10px] py-[6px] text-[10px] font-semibold tracking-[0.08em] text-app-faint uppercase">
                  <Cross />
                  <span>{group.title}</span>
                </div>
                <div className="space-y-[2px]">
                  {group.entries.map(({ item, flatIndex }) => {
                    const Icon = item.icon;
                    const isActive = flatIndex === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(flatIndex)}
                        onClick={() => executeItem(item)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-[12px] border px-[10px] py-[9px] text-left transition-colors ${
                          isActive
                            ? "border-dashed border-arche-accent bg-app-wash text-black"
                            : "border-transparent bg-transparent text-black/75 hover:bg-black/[0.03]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-[12px]">
                          <div
                            className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center border border-dashed ${
                              isActive
                                ? "border-arche-accent bg-arche-accent text-white"
                                : "border-arche-line bg-white text-black/70"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-[8px]">
                              <span className="arche-mono truncate text-[13px] font-semibold text-black">
                                {item.label}
                              </span>
                              {item.badge && (
                                <Badge tone={item.badgeTone ?? "neutral"}>{item.badge}</Badge>
                              )}
                            </div>
                            <p className="arche-mono truncate text-[11px] text-app-muted">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 transition-opacity ${
                            isActive ? "text-arche-accent opacity-100" : "opacity-0"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer hints */}
        <div className="arche-mono flex items-center justify-between border-t border-dashed border-arche-line bg-arche-bg px-[16px] py-[8px] text-[11px] text-app-muted">
          <div className="flex items-center gap-[14px]">
            <span className="inline-flex items-center gap-[5px]">
              <kbd className="border border-dashed border-arche-line bg-white px-[5px] py-[1px] text-[10px]">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-[5px]">
              <kbd className="inline-flex items-center border border-dashed border-arche-line bg-white px-[5px] py-[2px] text-[10px]">
                <CornerDownLeft className="h-2.5 w-2.5" />
              </kbd>
              Open
            </span>
          </div>
          <span className="hidden text-[10px] text-app-faint sm:inline">
            PASTE W…/C…/M…/G… OR INVOICE #
          </span>
        </div>
      </div>
    </div>
  );
}
