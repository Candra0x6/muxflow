"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Code2,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutDashboard,
  Menu,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Smartphone,
  Terminal,
  Wallet,
  Webhook,
  X,
} from "lucide-react";
import { Cross, Square } from "@/components/arche/primitives/Square";
import { TESTNET_CONFIG, contractExplorerUrl, truncateAddress } from "@/lib/config";
import { LedgerPill } from "./LedgerPill";
import { FreighterConnectButton } from "./FreighterConnectButton";

export const BUSINESS_NAV = [
  { label: "Dashboard", href: "/dashboard", exact: true, icon: LayoutDashboard },
  { label: "Balances & Yield", href: "/balances", exact: false, icon: Wallet },
  { label: "Invoices", href: "/invoices", exact: false, icon: FileText },
  { label: "POS Terminal", href: "/pos", exact: false, icon: Smartphone },
] as const;

export const DEVELOPER_NAV = [
  { label: "Overview", href: "/developers", exact: true, icon: Code2 },
  { label: "Contracts & Keys", href: "/developers/contracts", exact: false, icon: KeyRound },
  { label: "Webhooks", href: "/developers/webhooks", exact: false, icon: Webhook },
  { label: "Events & Indexer", href: "/developers/events", exact: false, icon: Activity },
  { label: "W-Compat Lab", href: "/developers/w-compat", exact: false, icon: ShieldCheck },
  { label: "API Docs", href: "/developers/docs", exact: false, icon: BookOpen },
] as const;

const CREATE_ITEMS = [
  {
    label: "New Invoice (W…)",
    desc: "Mint deterministic CAP-84 address at 0 rent",
    href: "/invoices?new=1",
    icon: FileText,
  },
  {
    label: "Open POS Terminal",
    desc: "Counter checkout & ESP32 OLED simulator",
    href: "/pos",
    icon: Smartphone,
  },
  {
    label: "Send Test Webhook",
    desc: "Sign & dispatch HMAC-SHA256 ERP payload",
    href: "/developers/webhooks",
    icon: Webhook,
  },
  {
    label: "Inspect W… Address",
    desc: "Validate SEP-23 0xb0 strkey & u64 ID",
    href: "/developers/w-compat",
    icon: ShieldCheck,
  },
] as const;

function isLinkActive(pathname: string, href: string, exact: boolean): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface AppNavProps {
  onOpenSearch: () => void;
  onToggleWorkbench: () => void;
  workbenchOpen: boolean;
}

export function AppNav({ onOpenSearch, onToggleWorkbench, workbenchOpen }: AppNavProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setCreateMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!createMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (createRef.current && !createRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCreateMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [createMenuOpen]);

  if (pathname === "/pos/standee") {
    return (
      <header className="print-hide sticky top-0 z-40 w-full bg-arche-bg/95 backdrop-blur-[6px]">
        <div className="arche-rails mx-auto flex h-[56px] w-full max-w-[1440px] items-center justify-between border-b border-dashed border-arche-line px-[30px] phone:px-[15px]">
          <Link
            href="/pos"
            className="arche-mono app-focus inline-flex items-center gap-[8px] text-[12px] font-medium text-black hover:text-arche-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to POS Terminal</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="arche-mono arche-btn-primary inline-flex h-[34px] cursor-pointer items-center gap-[8px] bg-black px-[14px] text-[12px] font-semibold text-white"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print A6 Standee</span>
          </button>
        </div>
      </header>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-arche-bg">
      {/* Brand + Workspace Header */}
      <div className="border-b border-dashed border-arche-line px-[18px] py-[16px]">
        <div className="flex items-center justify-between gap-[8px]">
          <Link
            href="/"
            className="arche-logo app-focus text-[20px]! text-black"
            aria-label="MuxFlow landing page"
          >
            MUXFLOW
          </Link>
          <Link
            href="/"
            className="arche-mono text-[10px] tracking-[0.08em] text-app-faint uppercase hover:text-arche-accent"
          >
            Home ↗
          </Link>
        </div>

        {/* Workspace Card */}
        <div className="relative mt-[12px] bg-white px-[10px] py-[8px]">
          <Square className="pointer-events-none" />
          <div className="relative flex items-center justify-between gap-[8px]">
            <div className="min-w-0">
              <p className="arche-mono truncate text-[12px] font-semibold text-black">
                Budi Coffee Export
              </p>
              <p className="arche-mono truncate text-[10px] text-app-faint">
                Merchant Account
              </p>
            </div>
            <span className="app-live size-[6px] shrink-0 rounded-full bg-arche-accent" />
          </div>
        </div>
      </div>

      {/* Two-Sided Navigation Sections (Stripe IA in Arche Blueprint Style) */}
      <nav
        aria-label="Primary dashboard navigation"
        className="flex-1 overflow-y-auto px-[12px] py-[16px]"
      >
        {/* Side A: Business */}
        <div>
          <div className="mb-[8px] flex items-center justify-between px-[8px]">
            <span className="arche-mono text-[10px] font-semibold tracking-[0.12em] text-app-faint uppercase">
              Business
            </span>
          </div>
          <ul className="flex flex-col gap-[2px]">
            {BUSINESS_NAV.map((item) => {
              const Icon = item.icon;
              const active = isLinkActive(pathname, item.href, item.exact);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`arche-mono app-focus group flex h-[34px] items-center justify-between border-l-2 px-[10px] text-[12.5px] transition-colors ${
                      active
                        ? "border-arche-accent bg-app-wash font-semibold text-black"
                        : "border-transparent text-black/65 hover:bg-black/[0.03] hover:text-black"
                    }`}
                  >
                    <span className="flex items-center gap-[9px]">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? "text-arche-accent" : "text-black/45 group-hover:text-black"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    <Cross className={active ? "" : "opacity-0"} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Dashed Blueprint Divider */}
        <div className="my-[16px] border-t border-dashed border-arche-line" />

        {/* Side B: Developers */}
        <div>
          <div className="mb-[8px] flex items-center justify-between px-[8px]">
            <span className="arche-mono text-[10px] font-semibold tracking-[0.12em] text-arche-accent uppercase">
              Developers
            </span>
          </div>
          <ul className="flex flex-col gap-[2px]">
            {DEVELOPER_NAV.map((item) => {
              const Icon = item.icon;
              const active = isLinkActive(pathname, item.href, item.exact);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`arche-mono app-focus group flex h-[34px] items-center justify-between border-l-2 px-[10px] text-[12.5px] transition-colors ${
                      active
                        ? "border-arche-accent bg-app-wash font-semibold text-black"
                        : "border-transparent text-black/65 hover:bg-black/[0.03] hover:text-black"
                    }`}
                  >
                    <span className="flex items-center gap-[9px]">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? "text-arche-accent" : "text-black/45 group-hover:text-black"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    <Cross className={active ? "" : "opacity-0"} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Sidebar Footer: Protocol 30 Status + Workbench Shortcut */}
      <div className="border-t border-dashed border-arche-line px-[14px] py-[12px]">
        <button
          type="button"
          onClick={onToggleWorkbench}
          aria-expanded={workbenchOpen}
          className={`arche-mono app-focus flex h-[34px] w-full cursor-pointer items-center justify-between border border-dashed px-[10px] text-[11.5px] font-medium transition-colors ${
            workbenchOpen
              ? "border-arche-accent bg-arche-accent text-white"
              : "border-arche-line bg-white text-black hover:border-arche-accent hover:text-arche-accent"
          }`}
        >
          <span className="flex items-center gap-[7px]">
            <Terminal className={`h-3.5 w-3.5 ${workbenchOpen ? "text-white" : "text-arche-accent"}`} />
            <span>Workbench</span>
          </span>
          <kbd
            className={`border px-[5px] py-[1px] text-[10px] ${
              workbenchOpen
                ? "border-white/40 text-white"
                : "border-dashed border-arche-line text-app-faint"
            }`}
          >
            ~
          </kbd>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Slim Sticky Top Strip: quiet & friendly on Business pages, full Protocol 30 detail on Developer pages */}
      <div className="print-hide sticky top-0 z-50 flex h-[28px] w-full items-center justify-between gap-[12px] border-b border-dashed border-app-expired/50 bg-[#fff5f0] px-[18px] text-[11px]">
        <div className="arche-mono flex min-w-0 items-center gap-[8px] truncate text-app-expired-ink">
          <span className="size-[6px] shrink-0 rounded-full bg-app-expired" />
          <span className="font-semibold tracking-[0.06em] uppercase">Testnet</span>
          <span className="hidden text-black/40 sm:inline">·</span>
          <span className="hidden truncate text-black/70 sm:inline">
            {pathname.startsWith("/developers")
              ? 'Stellar Protocol 30 "Bell" (CAP-84) · Single Treasury Contract'
              : "Sandbox demo mode — test funds only"}
          </span>
        </div>
        {pathname.startsWith("/developers") ? (
          <a
            href={contractExplorerUrl(TESTNET_CONFIG.contracts.muxflowTreasuryId)}
            target="_blank"
            rel="noopener noreferrer"
            className="arche-mono inline-flex shrink-0 items-center gap-[5px] text-[11px] font-medium text-arche-accent hover:underline"
          >
            <span>{truncateAddress(TESTNET_CONFIG.contracts.muxflowTreasuryId, 4, 4)}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <Link
            href="/developers"
            className="arche-mono inline-flex shrink-0 items-center gap-[5px] text-[11px] font-medium text-black/65 hover:text-arche-accent"
          >
            <span>Developer Tools →</span>
          </Link>
        )}
      </div>

      {/* 2. Fixed Desktop Left Sidebar (244px — Stripe Structural Rail in Arche Style) */}
      <aside
        aria-label="Dashboard sidebar"
        className="print-hide fixed top-[28px] bottom-0 left-0 z-40 hidden w-[244px] border-r border-dashed border-arche-line bg-arche-bg lg:block"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="print-hide fixed inset-0 z-50 lg:hidden">
          <div
            aria-hidden
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
          />
          <aside className="fixed top-[28px] bottom-0 left-0 z-10 w-[264px] border-r border-dashed border-arche-line bg-arche-bg shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="app-focus absolute top-[14px] right-[12px] z-10 inline-flex h-[28px] w-[28px] cursor-pointer items-center justify-center border border-dashed border-arche-line bg-white text-black"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* 3. Slim Sticky Topbar (offset lg:pl-[244px] — Stripe Command Bar in Arche Style) */}
      <header className="print-hide sticky top-[28px] z-30 w-full border-b border-dashed border-arche-line bg-arche-bg/92 backdrop-blur-[6px] lg:pl-[244px]">
        <div className="mx-auto flex h-[56px] w-full max-w-[1440px] items-center justify-between gap-[12px] px-[28px] phone:px-[14px]">
          {/* Left: Mobile Trigger + Stripe-style ⌘K Search Field */}
          <div className="flex min-w-0 flex-1 items-center gap-[10px]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="app-focus inline-flex h-[36px] w-[36px] shrink-0 cursor-pointer items-center justify-center border border-dashed border-arche-line bg-white text-black hover:border-arche-accent lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSearch}
              className="wl-field app-focus flex h-[36px] w-full max-w-[380px] cursor-pointer items-center justify-between gap-[10px] px-[12px] text-left text-[12px] text-black/55 transition-colors hover:border-arche-accent hover:text-black"
              title="Search routes, API docs, W… addresses, or invoice IDs (⌘K)"
            >
              <span className="flex min-w-0 items-center gap-[8px] truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-arche-accent" />
                <span className="truncate">Search invoices, W… addresses, docs…</span>
              </span>
              <kbd className="hidden shrink-0 border border-dashed border-arche-line bg-arche-bg px-[5px] py-[1px] text-[10px] font-medium text-app-faint sm:inline-flex">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Right: + Create Menu, Live LedgerPill, Freighter Connect */}
          <div className="flex shrink-0 items-center gap-[8px]">
            {/* + Create Dropdown */}
            <div ref={createRef} className="relative">
              <button
                type="button"
                onClick={() => setCreateMenuOpen((v) => !v)}
                aria-expanded={createMenuOpen}
                className="arche-mono arche-btn-primary app-focus inline-flex h-[36px] cursor-pointer items-center gap-[6px] bg-black px-[12px] text-[12px] font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Create</span>
              </button>

              {createMenuOpen && (
                <div className="absolute right-0 mt-[8px] w-[270px] bg-arche-bg p-[8px] shadow-lg">
                  <Square className="pointer-events-none" />
                  <div className="relative flex flex-col gap-[2px]">
                    {CREATE_ITEMS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setCreateMenuOpen(false)}
                          className="flex items-start gap-[10px] px-[10px] py-[8px] transition-colors hover:bg-app-wash"
                        >
                          <Icon className="mt-[2px] h-3.5 w-3.5 shrink-0 text-arche-accent" />
                          <div className="min-w-0">
                            <p className="arche-mono text-[12px] font-semibold text-black">
                              {item.label}
                            </p>
                            <p className="arche-mono text-[10.5px] leading-[14px] text-app-faint">
                              {item.desc}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden md:block">
              <LedgerPill />
            </div>

            <FreighterConnectButton />
          </div>
        </div>
      </header>
    </>
  );
}
