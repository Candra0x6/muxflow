# 10 — Stripe Dashboard UX Research & Dual-Sided User Flow Architecture

> **Audit & Design Date:** 15 December 2026  
> **Strategic Thesis:** MuxFlow is **"Stripe for Stellar CAP-84 `W...` Addresses & Blend v2.1 Auto-Yield."** Like Stripe, MuxFlow serves **two distinct user personas** inside one cohesive dashboard shell—keeping **Developer Infrastructure** (single-contract API, `@muxflow/w-compat`, Soroban CAP-84 event indexer, HMAC-SHA256 webhooks) front and center as the core product while presenting **Merchant Operations** (Invoices, Balances, Counter POS & ESP32 Terminal) as a crisp, real-world **Reference Application**.

---

## 1. Research Synthesis: Why Stripe's Information Architecture Wins

From analyzing Stripe Dashboard's 2025–2026 product architecture (Left Sidebar IA, Test Mode visual hierarchy, **Stripe Workbench** persistent bottom drawer, and **Stripe 3-Column Interactive API Docs**):

1. **Jobs-to-Be-Done Navigation (Not Flat Database Tabs):**
   - Stripe separates daily operational jobs (**Home, Balances, Invoices, Terminal**) from engineering integration jobs (**Developers: Overview, API Keys, Webhooks, Events/Logs, API Docs**).
   - Both sides share the **exact same live ledger state**—creating an invoice in the Business suite immediately triggers real CAP-84 `to_muxed_id` events and signed ERP webhooks visible in the Developer suite.
2. **Test Mode as a First-Class Visual Anchor:**
   - Stripe uses a persistent, high-contrast amber strip at the top of the viewport whenever operating in sandbox/test mode, pairing clean white operational surfaces (`#FFFFFF` / `#F7F8FA`) with unmistakable environment clarity.
   - For MuxFlow on Stellar Testnet, our amber top bar (`TESTNET MODE · Stellar Protocol 30 "Bell" (CAP-84)`) immediately communicates protocol context and reinforces radical transparency (`[LIVE BLEND V2]` vs `[MOCK VAULT — TESTNET FALLBACK]`).
3. **Stripe Workbench (`~` Bottom Drawer):**
   - Stripe's most loved 2025–2026 DX innovation is the collapsible bottom **Workbench** drawer accessible from any screen.
   - In MuxFlow, when a judge or developer runs a 1-click payment on `/pos` or `/invoices`, pressing `~` (or clicking `Workbench`) slides up live **CAP-84 `to_muxed_id` Soroban RPC events**, **HMAC-SHA256 webhooks**, a **`W...` StrKey Inspector**, and **CLI copy snippets** without leaving the page!
4. **Three-Column Interactive API Docs (`docs.stripe.com` Pattern):**
   - Left sticky outline (grouped by developer persona: Fintech/Exchange, Wallet/dApp, Backend/ERP, Hardware POS), middle concept/parameter documentation, and right sticky interactive code panel (`cURL`, `TypeScript SDK`, `Soroban Rust`, `ESP32 C++`) with **live inline "Try It" execution** against MuxFlow's real Testnet APIs!

---

## 2. Two-Sided User Persona Mapping (MuxFlow ↔ Stripe)

### Side A — Developer Infrastructure *(Core Product & SDK)*

| Developer Persona | Real-World Pain Solved by MuxFlow | MuxFlow Surface (Stripe Equivalent) | Primary Flow |
| :--- | :--- | :--- | :--- |
| **Fintech, Exchange & Payment Gateway Engineers** | Eliminates writing per-customer contract factories (rent sprawl) or brittle classic memo parsers. | **`/developers`** *(Developers Overview)* & **`/developers/contracts`** *(API Keys & Contract Registry)* | Inspect single `MuxFlowTreasury` (`C...`), simulate batch-minting deterministic `W...` addresses (`0 stroops` rent), copy SDK/contract calls, run `npx muxflow-demo`. |
| **Stellar Wallet & dApp Engineers** | Need ready-to-use tooling to test whether wallets/RPCs support Protocol 30 CAP-84 `W...` (`0xb0`) strkeys. | **`/developers/w-compat`** *(Workbench Testing Lab)* | Paste/inspect `W.../C.../M.../G...` bytes & CRC16, encode/decode up to `u64::MAX`, probe live Soroban RPC Protocol 30, review `WALLET_COMPAT_MATRIX` & fallback modes. |
| **Backend & ERP Integration Engineers** | Need automatic reconciliation webhooks without building a Soroban `getEvents` CAP-84 indexer from scratch. | **`/developers/webhooks`** *(Webhooks)*, **`/developers/events`** *(Events & Logs)*, **`/developers/docs`** *(Interactive API Docs)* | Inspect live decoded `to_muxed_id` events, test HMAC-SHA256 signatures (Jurnal Mekari / Xero / QuickBooks), run inline `"Try It"` requests in 3-column API Docs. |

### Side B — Merchant / Business *(Reference Application)*

| Business Role | Real-World Use Case (Budi Specialty Coffee Export) | MuxFlow Surface (Stripe Equivalent) | Primary Flow |
| :--- | :--- | :--- | :--- |
| **Finance / Ops Manager** | Track settled export volume, verify automatic Blend v2.1 yield accrual, withdraw funds to merchant wallet. | **`/`** *(Home)* & **`/balances`** *(Balances & Treasury)* | View KPIs, live Blend Testnet V2 bXLM collateral + MockVault positions, explicit `[LIVE BLEND V2]` vs `[MOCK VAULT]` badges, execute Freighter `Withdraw Yield`. |
| **Billing / AR Clerk** | Issue zero-rent multi-currency stablecoin invoices (`XLM`, `USDC`, `EURC`, `USDT0`) and reconcile to accounting ERP. | **`/invoices`** *(Payments & Invoices)* | Filter invoices, click `+ Create Invoice` to mint deterministic `W...`, open **Slide-Over Detail Drawer** for timeline + `to_muxed_id` + Stellar Expert link + CSV export. |
| **Counter Cashier / Hardware Integrator** | Accept instant counter payments via tablet POS, printed table standee, or ESP32 OLED/E-Ink reader. | **`/pos`** *(Stripe Terminal)* & **`/pos/standee`** *(Printable Standee)* | Switch between **Counter Tablet POS**, **ESP32 OLED/E-Ink Simulator** (with live 120-byte `/api/pos/status/[id]` JSON readout), and **A6 Printable Standee**; watch 5-second emerald **"Reconciled + Earning Blend Yield"** flash! |

---

## 3. End-to-End Dual-Flow Journey Diagram

```mermaid
flowchart LR
    subgraph DEV["Side A: Developer Infrastructure (Core Product)"]
        D1["/developers\nOverview & Quickstart"]
        D2["/developers/contracts\n1 C... → ∞ W... Registry"]
        D3["/developers/w-compat\n@muxflow/w-compat Lab"]
        D4["/developers/events\nCAP-84 RPC Indexer"]
        D5["/developers/webhooks\nERP HMAC Webhooks"]
        D6["/developers/docs\n3-Col Interactive API Docs"]
    end

    subgraph BIZ["Side B: Merchant Reference App"]
        B1["/\nHome Overview"]
        B2["/balances\nTreasury & Blend Yield"]
        B3["/invoices\nInvoices + Detail Drawer"]
        B4["/pos & /pos/standee\nCounter POS + ESP32 Sim"]
    end

    WB["Persistent Bottom Workbench Drawer (~)\nLive CAP-84 Events · Webhooks · W... Inspector · CLI"]

    B3 -->|"Mints W... (0 rent) & fires payment"| D4
    B4 -->|"1-Click Testnet / Freighter Pay"| D4
    D4 -->|"Auto-reconciles to_muxed_id"| D5
    D4 -->|"Updates Blend V2 bXLM"| B2
    DEV -.-> WB
    BIZ -.-> WB
```
