"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AppNav } from "./AppNav";
import { AppFooter } from "./AppFooter";
import { CommandSearchModal } from "@/components/CommandSearchModal";
import { WorkbenchDrawer, type WorkbenchTab } from "@/components/WorkbenchDrawer";

export function AppShellChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isStandee = pathname === "/pos/standee";
  const isDocs = pathname === "/developers/docs";
  const isDeveloperRoute = pathname.startsWith("/developers");

  const [searchOpen, setSearchOpen] = useState(false);
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>("overview");

  const toggleWorkbench = useCallback(() => {
    setWorkbenchOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }

      if (e.key === "`" || e.key === "~") {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        const isEditable =
          tag === "input" ||
          tag === "textarea" ||
          tag === "select" ||
          Boolean(target?.isContentEditable);
        if (!isEditable && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          setWorkbenchOpen((prev) => !prev);
        }
      }
    }

    function onOpenWorkbenchEvent(e: Event) {
      const detail = (e as CustomEvent<{ tab?: WorkbenchTab }>).detail;
      if (detail?.tab) {
        setWorkbenchTab(detail.tab);
      }
      setWorkbenchOpen(true);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("muxflow:open-workbench", onOpenWorkbenchEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("muxflow:open-workbench", onOpenWorkbenchEvent);
    };
  }, []);

  if (isStandee) {
    return (
      <div className="flex min-h-dvh flex-col bg-arche-bg text-black">
        <AppNav
          onOpenSearch={() => setSearchOpen(true)}
          onToggleWorkbench={toggleWorkbench}
          workbenchOpen={workbenchOpen}
        />
        <main className="mx-auto flex w-full max-w-[1000px] flex-1 flex-col px-[24px] py-[28px] phone:px-[14px]">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-arche-bg text-black">
      <AppNav
        onOpenSearch={() => setSearchOpen(true)}
        onToggleWorkbench={toggleWorkbench}
        workbenchOpen={workbenchOpen}
      />

      {/* Stripe Structural Main Column (offset right of 244px fixed Left Sidebar) */}
      <div className="flex flex-1 flex-col lg:pl-[244px]">
        <main
          className={`mx-auto flex w-full flex-1 flex-col px-[28px] pt-[28px] pb-[96px] phone:px-[14px] phone:pt-[20px] ${
            isDocs ? "max-w-[1440px]" : "max-w-[1260px]"
          }`}
        >
          {children}
        </main>
        <AppFooter onToggleWorkbench={toggleWorkbench} />
      </div>

      {(isDeveloperRoute || workbenchOpen) && (
        <WorkbenchDrawer
          open={workbenchOpen}
          onToggle={toggleWorkbench}
          onClose={() => setWorkbenchOpen(false)}
          activeTab={workbenchTab}
          onTabChange={setWorkbenchTab}
        />
      )}

      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onOpenWorkbench={() => setWorkbenchOpen((prev) => !prev)}
      />
    </div>
  );
}
