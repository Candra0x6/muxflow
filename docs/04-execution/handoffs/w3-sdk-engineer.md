## HANDOFF PACKET: [sdk-engineer] → [qa-auditor, devrel-lead, pm-lead]
- **Ticket(s):** T4.1, T4.2, T4.3 (EPIC-4: `npx muxflow-demo` Judge CLI) + QA Finding `G2-L5` hardening
- **Status:** `READY_FOR_GATE` *(Pending Gate G3 `qa-auditor` sign-off)*
- **Workspace / Branch:** `main` (`packages/muxflow-demo/**`, `scripts/seed-demo.ts`, `packages/w-compat/**`)
- **Timestamp (UTC):** 2026-12-14T18:26:06Z

---

### 1. Files Created / Modified
- `packages/muxflow-demo/package.json`, `tsconfig.json` — Executable CLI package (`bin.muxflow-demo = ./bin/muxflow-demo.mjs`) depending on `@muxflow/w-compat` (`workspace:*`), `@stellar/stellar-sdk@^17.5.0`, and `commander@^15.1.0`
- `packages/muxflow-demo/bin/muxflow-demo.mjs` — Executable Node entrypoint
- `packages/muxflow-demo/src/cli.ts` — 6-step live Testnet orchestrator with flags (`--asset`, `--path`, `--mock-vault`, `--contract`)
- `packages/muxflow-demo/src/config.ts` — Loads verified Testnet contract IDs & SACs from `config/testnet.json`
- `packages/muxflow-demo/src/soroban.ts` — Friendbot funding, Path A direct SAC `transfer(from, W..., amount)`, Path B atomic `pay_invoice`, Soroban RPC `getEvents` CAP-84 `to_muxed_id` verification, Blend V2 bXLM position readout, and HMAC webhook verification
- `scripts/seed-demo.ts` — Reproducible Testnet demo seeding helper
- `packages/w-compat/**` — Applied QA `G2-L5` hardening

---

### 2. Published Interfaces & Artifacts (Downstream Contract)
- **CLI Invocation:**
  - `pnpm --filter muxflow-demo start` (or `pnpm demo`)
  - `npx muxflow-demo` (executable `bin/muxflow-demo.mjs`)
- **Supported Flags:** `--asset`, `--path`, `--mock-vault`, `--contract`
- **Live Testnet Run Summary (Reported by `sdk-engineer` — Pending `qa-auditor` Re-Run):**
  - **Runtime:** **23.9s** (`< 30s` PRD/Gate G3 budget)
  - **Single-Contract Multiplexing:** 3 fresh deterministic `W...` invoice addresses on `MuxFlowTreasury` (`CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ`)
  - **Path A Direct SAC Transfer TX:** `e2cb311a...7463` *(full hash to be confirmed in `qa-auditor` live re-run)*
  - **Path B Atomic `pay_invoice` TXs:** `3ac19197...e331` & `f272d009...e5b`
  - **Blend V2 Yield Proof:** Live Blend Testnet V2 `bXLM` position jumped **`13.6695 → 18.2258`**
  - **ERP Webhook Proof:** HMAC-SHA256 payload built, signed, and verified via `@muxflow/w-compat`

---

### 3. Verification Evidence (Reported by `sdk-engineer` — Pending `qa-auditor` Audit)
- `pnpm --filter muxflow-demo build` & `typecheck` → **PASS** (0 errors)
- `pnpm --filter muxflow-demo start` → **PASS in 23.9s** live on Stellar Testnet Protocol 30
- `scripts/seed-demo.ts` → **Verified**

---

### 4. Known Caveats / Notes for Downstream (Gate G3 & Wave 4)
- **`qa-auditor`:** Run `pnpm --filter muxflow-demo start` (plus `npm pack` / tarball dry-run check for `T4.3`), record full live Horizon-verified TX hashes from the clean run, verify `<30s` completion, and confirm `G2-L5` closure + zero regressions in `@muxflow/w-compat` (`22/22` Vitest).
- **`devrel-lead`:** Use verified `npx muxflow-demo` command output & Stellar Expert links in root `README.md` and 3-minute video demo.
