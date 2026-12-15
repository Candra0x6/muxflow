# MuxFlow — Master Documentation Index

> **Project:** **MuxFlow** (*Single-Contract Million-Invoice Settlement Engine via CAP-84 `W...` Muxed Contract Addresses with Blend v2.1 Auto-Yield*)  
> **Hackathon:** Stellar Hacks: Full Orbit (14–29 December 2026)  
> **Status:** Testnet Deployed, QA Audited (Gate G2 & G3 PASS), & Stripe-Grade Two-Sided Dashboard Ready

---

## Quick Overview

**MuxFlow** gives every merchant invoice and fintech customer a deterministic, unique `W...` smart-contract deposit address (`CAP-84`, Protocol 30 "Bell") backed by **one single Soroban Treasury contract**—zero per-customer deployment rent, zero manual memo typos—and automatically routes settled stablecoins (`USDC`, `EURC`, `USDT0`) into **Blend v2.1** lending pools to earn yield from the moment of settlement.

Alongside the merchant app & POS, MuxFlow ships:
1. **`MuxFlowTreasury` (Soroban Rust, SDK `30.0.0`)** — Dual-path CAP-84 settlement + Blend v2.1 auto-yield adapter (with transparent Blend-compatible Mock Vault fallback for Testnet assets not yet listed on Blend Testnet).
2. **`@muxflow/w-compat` (TypeScript SDK)** — `W...` / `C...` / `M...` StrKey encoder, decoder, validator, wallet compatibility probe, and signed ERP/accounting webhook templates.
3. **`npx muxflow-demo` (Zero-Setup CLI)** — One-command Judge Clone-and-Run script that generates 3 deterministic `W...` invoice addresses, executes live Testnet transfers, verifies CAP-84 `to_muxed_id` reconciliation, and confirms Blend yield accrual.
4. **Editorial Landing Page & Two-Sided Blueprint Web Dashboard (`@muxflow/web`)** — Pairs the **Editorial Landing Page** (`/` with live Protocol 30 Testnet telemetry) with the `(app)` Two-Sided Blueprint Dashboard: **Business Reference App** (`/dashboard`, `/balances`, `/invoices`, `/pos` + ESP32 OLED/E-Ink Simulator, `/pos/standee`) and **Developer Infrastructure** (`/developers`, `/developers/contracts`, `/developers/webhooks`, `/developers/events`, `/developers/w-compat`, `/developers/docs` 3-Column Interactive API Docs), backed by a persistent bottom **`Workbench (~)`** drawer.

---

## Documentation Map

| Phase | Document | Owner Role | Purpose |
| :--- | :--- | :--- | :--- |
| **01. Research** | [hackathon-brief-and-strategy.md](01-research/hackathon-brief-and-strategy.md) | Product Manager / DevRel | Full Orbit rules, timeline (Dec 14–29), $10K prize structure, 100-pt rubric strategy, judge profiles & critical Q&A prep |
| **01. Research** | [tech-stack-cap84-blend-research.md](01-research/tech-stack-cap84-blend-research.md) | Principal Architect | Verified technical dossier: Protocol 30 Bell, CAP-84 (`W...` `0xb0`, `SC_ADDRESS_TYPE_MUXED_CONTRACT`, `to_muxed_id`), SDK versions (`soroban-sdk 30.0.0`, `stellar-sdk 17.5.0`), Blend v2.1 Testnet registry, Testnet assets, local toolchain audit |
| **02. Product** | [prd-muxflow.md](02-product/prd-muxflow.md) | Product Manager | Personas, user journeys, functional & non-functional requirements, MoSCoW prioritization, acceptance criteria |
| **02. Product** | [stripe-ux-research-and-dual-flow.md](02-product/stripe-ux-research-and-dual-flow.md) | Product / UX Lead | Stripe Dashboard UX research synthesis, Two-Sided persona mapping (Developer Infrastructure vs. Merchant Reference App), `~` Workbench drawer, and dual-flow Mermaid journey |
| **02. Product** | [demo-pos-and-pitch-playbook.md](02-product/demo-pos-and-pitch-playbook.md) | DevRel & Pitch Lead | 60-second hook script, 3-minute live demo storyboard, physical QR standee + POS workflow, `npx muxflow-demo` judge guide, submission checklist |
| **02. Product** | [submission-pack.md](02-product/submission-pack.md) | DevRel & Pitch Lead | Ready-to-paste DoraHacks submission copy, verified Testnet proofs, 3-minute HD video cue sheet, and zero-PII deploy runbook |
| **03. Architecture** | [system-architecture.md](03-architecture/system-architecture.md) | Principal Architect | Dual-Path Settlement architecture (Direct `W...` + Reconciler vs Atomic `pay_invoice`), monorepo structure, Mermaid sequence diagrams, security model |
| **03. Architecture** | [stripe-dashboard-layout-spec.md](03-architecture/stripe-dashboard-layout-spec.md) | Frontend / UX Architect | Stripe Light visual design system, complete 11-route Two-Sided layout spec, ESP32 OLED/E-Ink simulator, 3-column interactive API docs, and persistent `Workbench (~)` drawer spec |
| **03. Architecture** | [rollover-style-replication-plan.md](03-architecture/rollover-style-replication-plan.md) | Frontend / UX Architect | Editorial Blueprint Style System & Dual-Flow Plan: visual tokens, Editorial Landing (`/`) + `(app)` 11-route blueprint shell map, and multi-agent execution plan |
| **03. Architecture** | [smart-contract-spec.md](03-architecture/smart-contract-spec.md) | Soroban SC Engineer | Rust contract interfaces (`MuxFlowTreasury`, `MockYieldVault`), storage layout (strict CAP-84 compliance), TTL management, Blend v2.1 `submit()` integration, test matrix |
| **03. Architecture** | [sdk-cli-and-webhook-spec.md](03-architecture/sdk-cli-and-webhook-spec.md) | SDK / Backend Engineer | `@muxflow/w-compat` API spec, unit test vectors, wallet compatibility probe, ERP webhook schema & HMAC signing, `npx muxflow-demo` flow |
| **04. Execution** | [engineering-backlog-and-milestones.md](04-execution/engineering-backlog-and-milestones.md) | Product Manager | Sprint schedule (Dec 14–29), Epics → Stories → Tasks, dependency DAG, Definition of Done, risk register |
| **04. Execution** | [agent-swarm-workflow.md](04-execution/agent-swarm-workflow.md) | Engineering Manager / Orchestrator | Professional 7-role SDLC Multi-Agent & Antigravity `/swarm` operating manual, RACI, handoff contracts, quality gates, ready-to-launch worker briefs |
| **04. Execution** | [qa-audit-report.md](04-execution/qa-audit-report.md) | Independent QA & Security Auditor | Gate G2 & Gate G3 independent audit findings, live Testnet Horizon verification, SSRF/Zod/PII checks |

---

## Naming & Scope Decisions (Baseline)

- **Product & Package Brand:** **MuxFlow** (`@muxflow/w-compat`, `npx muxflow-demo`), developed inside workspace folder `Floian`.
- **Target Network:** **Stellar Testnet** (Protocol 30 "Bell" active) with live **Blend v2** Testnet pool (`CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`) plus an explicit, documented Blend-compatible `MockYieldVault` fallback for non-Blend Testnet assets (`EURC`, `USDT0`).
- **Physical & IoT Demo Element:** Printable **A6 QR Standee** (`/pos/standee`) + **Counter Tablet POS & ESP32 OLED/E-Ink Simulator** (`/pos`, polling live 120-byte `GET /api/pos/status/[id]` JSON), paired with one-command `npx muxflow-demo` for remote judges.
- **Execution Gate:** All planning documents are reviewed and approved by Project Lead before spawning the build swarm.
