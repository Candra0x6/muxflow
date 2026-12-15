# 09 — Professional SDLC Multi-Agent & Antigravity Swarm Workflow

> **Purpose:** Operating manual for building **MuxFlow** like a high-velocity, senior Web3 engineering organization—using clearly separated professional roles, strict directory ownership, typed handoff contracts, independent QA gates, and Antigravity's native **`/swarm`** (or `invoke_subagent`) orchestration.

---

## 1. Organizational Topology (1 Coordinator + 7 Specialist Roles)

```mermaid
flowchart TB
    USER["Project Lead (Founder / Final Approver)"]
    COORD["Coordinator / Engineering Manager\n(Swarm Orchestrator & Integration Lead)"]

    PM["1. pm-lead\nProduct Manager\n(Backlog, Scope, AC, Rubric)"]
    ARCH["2. arch-lead\nPrincipal Architect\n(Monorepo, ABI, Registry)"]
    SC["3. sc-engineer\nSoroban SC Engineer\n(Rust SDK 30, CAP-84, Blend)"]
    SDK["4. sdk-engineer\nSDK & CLI Engineer\n(@muxflow/w-compat, CLI, Webhooks)"]
    FE["5. fe-engineer\nFrontend & POS Engineer\n(Next.js App, POS, Standee)"]
    QA["6. qa-auditor\nQA & Security Auditor\n(Adversarial Review, E2E, PII)"]
    DEVREL["7. devrel-lead\nDevRel & Pitch Lead\n(README, Docs, Video, Submission)"]

    USER <--> COORD
    COORD <--> PM
    PM -. "Prioritized Tickets & AC" .-> COORD
    COORD --> ARCH
    ARCH -. "Handoff: Monorepo + Blend ABI" .-> SC
    ARCH -. "Handoff: Monorepo + Types" .-> SDK
    SC -. "Handoff: Deployed Testnet IDs + ABI" .-> SDK
    SC -. "Handoff: Deployed Testnet IDs + ABI" .-> FE
    SDK -. "Handoff: @muxflow/w-compat + Reconciler" .-> FE
    SC --> QA
    SDK --> QA
    FE --> QA
    QA -. "Gate Sign-off + Verified TX Hashes" .-> DEVREL
    DEVREL --> COORD
```

---

## 2. Role Charter, File Ownership & Workspace Mode

To guarantee **zero git merge conflicts** during parallel execution, every role owns an **exclusive write boundary** and a specific Antigravity Swarm workspace mode:

| Roster Name | Professional Role | Exclusive Write Paths | Antigravity `workspace` Mode | Core Deliverable |
| :--- | :--- | :--- | :---: | :--- |
| **`coordinator`** | Engineering Manager / Orchestrator | Root integration, merge commits, `docs/04-execution/handoffs/` | `inherit` (main) | Wave scheduling, branch integration, RAM-safe build gating, reporting to Project Lead |
| **`pm-lead`** | Product Manager | `docs/02-product/**`, `docs/04-execution/sprint-board.md` | `inherit` | Ticket slicing, dependency unblocking, acceptance criteria verification, 100-pt rubric audit |
| **`arch-lead`** | Principal Systems Architect | Root `Cargo.toml`, `package.json`, `pnpm-workspace.yaml`, `config/testnet.json`, `docs/03-architecture/**` | `share` (Wave 1) | Clean monorepo bootstrap, `stellar-cli 30.0.1` check, live Blend Testnet V2 ABI probe |
| **`sc-engineer`** | Soroban Smart Contract Engineer | `contracts/**`, `scripts/deploy-testnet.sh` | `share` (Wave 2) | `MuxFlowTreasury`, `MockYieldVault`, `SC-01..SC-10` Rust tests, live Testnet deploy |
| **`sdk-engineer`** | SDK, Backend & DevEx Engineer | `packages/w-compat/**`, `packages/muxflow-demo/**`, `scripts/seed-demo.ts` | `share` (Wave 2 & 3) | `@muxflow/w-compat`, Vitest suite, ERP webhook templates, `npx muxflow-demo` CLI |
| **`fe-engineer`** | Frontend & POS Engineer | `apps/web/**` | `share` (Wave 3) | Next.js Merchant Dashboard, `/pos` + QR Standee, `/compat` Playground, Reconciler & Demo-Pay APIs |
| **`qa-auditor`** | QA & Security Auditor | `docs/04-execution/qa-audit-report.md` *(read-only on source code; reports defects back to authors)* | `inherit` | Adversarial contract/SDK audit, CAP-84 compliance check, E2E Testnet test, zero-PII check |
| **`devrel-lead`** | DevRel & Pitch Lead | Root `README.md`, `packages/w-compat/README.md`, `docs/02-product/submission-pack.md` | `share` (Wave 4) | Judge-ready README with real Testnet TX hashes, demo script, DoraHacks submission checklist |

> **Golden Rule of Professional Separation:** **`qa-auditor` NEVER patches production code directly**, and **authors NEVER approve their own Quality Gate**. Defects found by `qa-auditor` are routed through `pm-lead` / `coordinator` back to the owning engineer (`sc-engineer`, `sdk-engineer`, or `fe-engineer`) with exact reproduction steps.

---

## 3. RACI Matrix

*(**R** = Responsible / Builds, **A** = Accountable / Approves, **C** = Consulted, **I** = Informed)*

| Deliverable / Epic | `pm-lead` | `arch-lead` | `sc-engineer` | `sdk-engineer` | `fe-engineer` | `qa-auditor` | `devrel-lead` | `coordinator` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Sprint Board & Rubric Tracking | **R** | C | I | I | I | C | C | **A** |
| EPIC-1: Monorepo & Blend ABI Probe | I | **R** | C | C | I | I | I | **A** |
| EPIC-2: Soroban Contracts + Deploy | C | C | **R** | I | I | **A** *(Gate)* | I | **A** *(Merge)* |
| EPIC-3: `@muxflow/w-compat` + Webhooks | C | C | I | **R** | C | **A** *(Gate)* | C | **A** *(Merge)* |
| EPIC-4: `npx muxflow-demo` CLI | C | I | C | **R** | I | **A** *(Gate)* | C | **A** *(Merge)* |
| EPIC-5: Next.js Dashboard + POS | C | C | I | C | **R** | **A** *(Gate)* | C | **A** *(Merge)* |
| EPIC-6: Security Audit & E2E QA | I | C | C | C | C | **R** | I | **A** |
| EPIC-6: README, Deploy & Pitch Pack | C | I | I | I | C | C | **R** | **A** |

---

## 4. Standardized Handoff Contract (Inter-Agent Protocol)

Every time a worker finishes a task or hands off an interface to downstream agents, they MUST post a structured **Handoff Packet** on the swarm board (and/or save it to `docs/04-execution/handoffs/<wave>-<role>.md`). No downstream wave begins until the upstream Handoff Packet is verified by `coordinator` + `pm-lead`.

### Handoff Packet Template

```markdown
## HANDOFF PACKET: [<ROLE>] → [<NEXT_ROLE(S)>]
- **Ticket(s):** T2.1, T2.2, T2.3, T2.4
- **Status:** READY_FOR_GATE | BLOCKED | NEEDS_FIX
- **Workspace / Branch:** `share/sc-engineer`

### 1. Files Created / Modified
- `contracts/muxflow-treasury/src/lib.rs`
- `contracts/mock-yield-vault/src/lib.rs`
- `config/testnet.json` *(updated contract IDs)*

### 2. Published Interfaces & Artifacts (Downstream Contract)
- **MuxFlowTreasury (Testnet):** `C...XXXX`
- **MockYieldVault (Testnet):** `C...YYYY`
- **Sample Verified TX Hashes:**
  - Atomic `pay_invoice` (`W...`): `<tx_hash>`
  - Live Blend Testnet V2 supply: `<tx_hash>`
- **Exported Contract Methods:** `pay_invoice(from, to: MuxedAddress, asset, amount)`, `reconcile_and_sweep(...)`, `withdraw_yield(...)`, `get_invoice(u64)`

### 3. Verification Evidence (Exact Commands Run)
- `cargo test --workspace` → **10/10 passed**
- `stellar contract build` → WASM size `24.8 KB` (< 64 KB limit)
- Live Testnet invoke check → **PASS**

### 4. Known Caveats / Notes for Downstream
- Blend Testnet V2 `submit()` uses `request_type = 2` (`SupplyCollateral`) and invokes `token.transfer(spender, pool, amount)`.
- Circle Testnet EURC routes to `MockYieldVault` (`adapter_kind = 2`).
```

---

## 5. Five-Wave Execution Pipeline & Continuous Auto-Advance Mode

> **Continuous Execution Mandate (Approved by Project Lead):** Waves are strictly an internal dependency & RAM-safety pipeline, **NOT human pause points**. Once a Quality Gate (`G1`, `G2`, `G3`) passes all automated criteria, `@coordinator` **immediately and autonomously advances** to the next wave without stopping to wait for user input. Execution runs end-to-end straight through Gate G4 until the entire product is built, tested, audited, and live on Stellar Testnet.

```mermaid
flowchart LR
    W1["Wave 1: Foundation\narch-lead + pm-lead"] --> G1{"Gate G1\nCLI 30.0.1 +\nBlend ABI OK?"}
    G1 -->|Pass| W2["Wave 2: Core Parallel\nsc-engineer || sdk-engineer"]
    W2 --> G2{"Gate G2\nqa-auditor:\ncargo test + vitest\n+ Testnet Deploy"}
    G2 -->|Pass| W3["Wave 3: App & CLI Parallel\nfe-engineer || sdk-engineer (CLI)"]
    W3 --> G3{"Gate G3\nqa-auditor:\nE2E POS + CLI +\nSecurity + PII"}
    G3 -->|Pass| W4["Wave 4: Release & Pitch\ndevrel-lead + fe-engineer (deploy)"]
    W4 --> G4{"Gate G4\nProject Lead Final Review\n& DoraHacks Submit"}
```

### Mandatory Quality Gates

| Gate | Triggered After | Verifier | Hard Pass Criteria (Zero Exceptions) |
| :---: | :--- | :--- | :--- |
| **G1 — Foundation Gate** | Wave 1 (`arch-lead`) | `coordinator` + `pm-lead` | Clean git repo (Dec 14+); `stellar --version` == `30.0.1`; live Blend Testnet V2 `submit()` signature confirmed; `pnpm install` clean. |
| **G2 — Core Engine Gate** | Wave 2 (`sc-engineer` + `sdk-engineer`) | `qa-auditor` | `cargo test` 100% pass (`SC-01..SC-10`); WASM < 64 KB; **0 `MuxedAddress` storage keys**; `MuxFlowTreasury` + `MockYieldVault` deployed on Testnet with live TX hashes; `@muxflow/w-compat` Vitest 100% pass. |
| **G3 — Product & Security Gate** | Wave 3 (`fe-engineer` + `sdk-engineer`) | `qa-auditor` | `npx muxflow-demo` runs cleanly end-to-end (<30s, 3 `W...` addresses on 1 contract); POS flashes green in ~5s; Next.js `pnpm build` passes cleanly; zero critical/high security findings; zero personal name/email grep hits. |
| **G4 — Submission Gate** | Wave 4 (`devrel-lead`) | `pm-lead` + **Project Lead** | Live URL returns 200 with zero console errors; `README.md` verified against live Testnet IDs & TX hashes; 3-min video recorded; rubric self-audit ≥ 94/100. |

### Hardware & RAM Safety Protocol (14 GB Laptop Rule)
- **Never run Rust compilation (`cargo build`/`stellar contract build`) and Next.js production build (`next build`) concurrently.**
- During Wave 2: `sc-engineer` runs Rust builds while `sdk-engineer` runs lightweight TypeScript/Vitest (low RAM).
- During Wave 3: `sc-engineer` is already finished/killed! `fe-engineer` runs Next.js (`cpus: 4, workerThreads: false`) while `sdk-engineer` builds the tiny Node CLI.
- All `pnpm` / `cargo` commands automatically run through `~/.local/bin/` 4-core shims.

---

## 6. How to Run This Workflow in Antigravity (`/swarm` Ready Blueprint)

When Project Lead approves the planning docs and starts **`/swarm`**, the coordinator executes the following clean lifecycle:

### Step 0: Initialize Swarm & Board
- `swarm(action="title", title="MuxFlow — Stellar Full Orbit Build")`
- Spawn `pm-lead` (`workspace="inherit"`) and `arch-lead` (`workspace="share"`) for **Wave 1**.

### Step 1: Copy-Paste Worker Briefs (Ready for `/swarm`)

#### Brief: `pm-lead` (Persistent across Waves 1–4)
> You are **Product Manager (`pm-lead`)** for **MuxFlow** (Stellar Hacks: Full Orbit). Read `docs/README.md`, `docs/02-product/prd-muxflow.md`, and `docs/04-execution/engineering-backlog-and-milestones.md`. Maintain `docs/04-execution/sprint-board.md`, validate every Handoff Packet against PRD acceptance criteria, guard against scope creep, and track our 100-point rubric score. Never write application code; report gate readiness and blockers to `@coordinator`.

#### Brief: `arch-lead` (Wave 1)
> You are **Principal Architect (`arch-lead`)** for **MuxFlow**. Read `docs/01-research/tech-stack-cap84-blend-research.md` and `docs/03-architecture/system-architecture.md`. Complete **EPIC-1 (T1.1–T1.4)**: initialize clean Git/pnpm/Cargo monorepo, verify/upgrade `stellar-cli 30.0.1`, probe live Blend Testnet V2 (`CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`) `submit()` ABI & reserves, and write `config/testnet.json`. Post a complete Handoff Packet when done.

#### Brief: `sc-engineer` (Wave 2 — Parallel with `sdk-engineer`)
> You are **Soroban Smart Contract Engineer (`sc-engineer`)** for **MuxFlow**. Read `docs/03-architecture/smart-contract-spec.md` and `config/testnet.json`. Own ONLY `contracts/**` and `scripts/deploy-testnet.sh`. Complete **EPIC-2 (T2.1–T2.4)** using `soroban-sdk 30.0.0`: implement `MockYieldVault` and `MuxFlowTreasury` (strict CAP-84: NEVER use `MuxedAddress` as storage key; enforce `to.address() == current_contract_address()`), pass all `SC-01..SC-10` tests, deploy to Stellar Testnet, configure asset routes, and execute verified Testnet smoke transactions. Post your Handoff Packet with live Contract IDs & TX hashes for `@qa-auditor`.

#### Brief: `sdk-engineer` (Wave 2: EPIC-3, then Wave 3: EPIC-4)
> You are **SDK & DevEx Engineer (`sdk-engineer`)** for **MuxFlow**. Read `docs/03-architecture/sdk-cli-and-webhook-spec.md`. Own ONLY `packages/w-compat/**`, `packages/muxflow-demo/**`, and `scripts/seed-demo.ts`. In Wave 2, complete **EPIC-3 (T3.1–T3.5)**: implement `@muxflow/w-compat` on `@stellar/stellar-sdk@^17.5.0` (W/C/M/G StrKey validation, CAP-84 `to_muxed_id` parser, wallet/RPC probe, HMAC-SHA256 ERP webhooks + Xero/QuickBooks/Jurnal templates) with 100% Vitest pass. In Wave 3 (after Gate G2), complete **EPIC-4 (T4.1–T4.3)**: build and live-test `npx muxflow-demo` on Testnet. Post Handoff Packets after each wave.

#### Brief: `fe-engineer` (Wave 3 — Parallel with `sdk-engineer` CLI)
> You are **Frontend & POS Engineer (`fe-engineer`)** for **MuxFlow**. Read `docs/02-product/prd-muxflow.md`, `docs/03-architecture/system-architecture.md`, and `docs/02-product/demo-pos-and-pitch-playbook.md`. Own ONLY `apps/web/**`. Complete **EPIC-5 (T5.1–T5.5)**: Next.js App Router (`cpus: 4, workerThreads: false`), Merchant Dashboard (`/`), Invoice Ledger (`/invoices`), Cashier POS (`/pos`) + Printable QR Standee (`/pos/standee`) with 5-second emerald settlement flash + 1-click Testnet Demo Payer + Freighter signing, `/compat` Playground, and Reconciler/Webhook API routes consuming `@muxflow/w-compat`. Badge `[LIVE BLEND V2]` vs `[MOCK VAULT]` transparently. Post Handoff Packet for `@qa-auditor`.

#### Brief: `qa-auditor` (Gates G2 & G3)
> You are **QA & Security Auditor (`qa-auditor`)** for **MuxFlow**. You are strictly independent—do NOT edit source code; write your findings to `docs/04-execution/qa-audit-report.md`. Verify: (1) CAP-84 storage key & `MuxedAddress` auth invariants, (2) checked math & solvency check on `reconcile_and_sweep`, (3) HMAC timing-safe verification & replay window, (4) full `cargo test`, `pnpm test`, `pnpm build`, and live Testnet `npx muxflow-demo` run, (5) zero personal info/emails across build outputs. Issue `PASS` or `FAIL` with exact reproduction tickets to `@coordinator` and `@pm-lead`.

#### Brief: `devrel-lead` (Wave 4)
> You are **DevRel & Pitch Lead (`devrel-lead`)** for **MuxFlow**. Read `docs/01-research/hackathon-brief-and-strategy.md` and `docs/02-product/demo-pos-and-pitch-playbook.md` plus `@qa-auditor`'s verified TX hashes. Own root `README.md`, `packages/w-compat/README.md`, and `docs/02-product/submission-pack.md`. Produce a judge-ready README (architecture diagram, live Testnet contract IDs, clickable Stellar Expert TX hashes, explicit Live Blend vs Mock Vault transparency section, 1-command `npx muxflow-demo` guide) and final DoraHacks submission text.

### Step 2: Merge & Teardown Hygiene
- After each Wave passes its Quality Gate, `@coordinator` merges each finished `share` worker's edits cleanly into the main workspace, verifies tests still pass on the integrated tree, and retires (`kill`) completed wave workers before spawning the next wave so memory and context stay spotless.
