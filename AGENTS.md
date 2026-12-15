# AGENTS.md — MuxFlow (Stellar Protocol 30 "Bell" / CAP-84)

> **90-Second Replication Guide for Developers & AI Coding Agents**  
> **Repo:** MuxFlow — Single-Contract Million-Invoice Settlement Engine (`W...` CAP-84 + Blend v2.1 Auto-Yield + `@muxflow/w-compat`)  
> **Target Network:** Stellar Testnet (`Protocol 30 "Bell"`, active `CAP-84`, `CAP-87`, `CAP-88`)

---

## 1. 90-Second End-to-End Replication (Zero Secrets Required)

Any developer or AI agent can clone this repository and replicate the live Stellar Protocol 30 CAP-84 `W...` + Blend v2.1 flow on Testnet in under 90 seconds:

```bash
# 1. Install workspace dependencies (~15s)
pnpm install

# 2. Verify Soroban Rust contracts + CAP-84 negative host-trap tests (16/16 pass, ~2s)
cargo test --workspace

# 3. Build & test the @muxflow/w-compat TypeScript SDK (22/22 pass, ~2s)
pnpm --filter @muxflow/w-compat build && pnpm --filter @muxflow/w-compat test

# 4. Run 3 LIVE W... invoice settlements on Stellar Testnet + Blend V2 bToken delta (~25s)
pnpm --filter muxflow-demo build && pnpm --filter muxflow-demo start

# 5. Launch the Editorial Landing Page (/) & Two-Sided Blueprint Dashboard ((app))
pnpm --filter @muxflow/web dev
```

---

## 2. Hard Protocol 30 (CAP-84) & Engineering Invariants

When modifying or extending MuxFlow, agents MUST obey these verified invariants:

1. **NEVER store a `MuxedAddress` (`W...` or `M...`) as a Soroban contract storage key.**
   - Protocol 30 host traps immediately on `SC_ADDRESS_TYPE_MUXED_CONTRACT` storage keys.
   - Always validate `to.address() == env.current_contract_address()`, extract `let invoice_id = to.id().ok_or(MuxFlowError::MissingMuxedId)?;`, and store under `DataKey::Invoice(u64)` in `Persistent` storage (`contracts/muxflow-treasury/src/storage.rs`).
   - Do not delete `sc10_negative_host_traps_on_muxed_address_storage_key` (`SC-10b` in `contracts/muxflow-treasury/src/test.rs`).
2. **Preserve Dual-Path Solvency & TTL Hygiene.**
   - Soroban SAC `transfer` has no receiver callback hook. Path A (`reconcile_and_sweep`) MUST keep the on-chain solvency check (`live_balance.checked_sub(accounted_idle) >= amount`) before marking any invoice `PaidAndYielding`.
   - Every write to `Instance` or `Persistent` storage MUST extend TTL via `storage::extend_instance_ttl` / `storage::extend_invoice_ttl` (`INSTANCE_LIFETIME_THRESHOLD = 17_280`, `BUMP = 518_400`) to prevent Soroban state archival.
   - `settled_timestamp` uses `env.ledger().timestamp()` cleanly (`u64`), compatible with CAP-88 ledger timing evolution without assuming fixed whole-second block intervals.
3. **Never Import Legacy `blend-contract-sdk` (`v22`) into Cargo.**
   - `MuxFlowTreasury` runs on **`soroban-sdk = "30.0.0"`** (`stellar-cli 30.0.1`, `wasm32v1-none`). Keep the minimal zero-conflict Blend v2/v2.1 ABI in `contracts/muxflow-treasury/src/blend.rs` (`BlendRequest`, `BlendPositions`, `submit`, scoped `authorize_as_current_contract`).
4. **Enforce `@stellar/stellar-sdk` 17.5.0 Singularity & pnpm 11 Rules.**
   - `pnpm-workspace.yaml` pins `overrides: { "@stellar/stellar-sdk": "17.5.0" }` and `allowBuilds`. Never move `overrides` back into `package.json`.
   - In `apps/web/next.config.ts`, ALWAYS preserve `experimental: { cpus: 4, workerThreads: false }` and `productionBrowserSourceMaps: false`.
5. **Radical Transparency & Zero PII.**
   - Live Blend Testnet V2 (`CCEB...4HGF`) supports `XLM` & `USDC_BLEND` (`[LIVE BLEND V2]`). Circle Testnet `USDC`, `EURC`, and Testnet `USDT0` route to `MockYieldVault` (`CA7F...WYFW`) and MUST remain explicitly badged `[MOCK VAULT — TESTNET FALLBACK]`.
   - Never commit personal names, personal emails, or Stellar secret keys (`S[A-Z2-7]{55}`).
   - Keep `GET /api/compat/probe` restricted to the strict HTTPS Stellar RPC allowlist (`apps/web/src/app/api/compat/probe/route.ts`).

---

## 3. Monorepo Map & Ownership

| Path | Stack & Role | Primary Verification Command |
| :--- | :--- | :--- |
| `contracts/muxflow-treasury/` | Rust `soroban-sdk 30.0.0` single-contract CAP-84 treasury + Blend v2.1 router | `cargo test --workspace` |
| `contracts/mock-yield-vault/` | Blend-ABI-identical Testnet fallback vault (4.80% APY) | `cargo test --workspace` |
| `packages/w-compat/` | `@muxflow/w-compat` TS SDK (`0xb0` StrKey, CAP-84 `to_muxed_id` parser, RPC/wallet probe, timing-safe HMAC ERP webhooks) | `pnpm --filter @muxflow/w-compat test` |
| `packages/muxflow-demo/` | Zero-config Testnet verification CLI (3 `W...` invoices on 1 contract in <30s) | `pnpm --filter muxflow-demo start` |
| `apps/web/` | Next.js `16.5.1` Editorial Landing (`/`) + Two-Sided Blueprint Dashboard (`(app)`: Business + Developers + 3-Col Interactive API Docs) | `pnpm --filter @muxflow/web typecheck && pnpm --filter @muxflow/web build` |
| `config/testnet.json` | Single source of truth for live Testnet Contract IDs, SACs, & Horizon-verified TX hashes | Verified against Horizon Testnet |
| `docs/` | Research, PRD, Architecture specs, DoraHacks Submission Pack, & QA Audit Reports (`G2`, `G3`, `G3b`, `G3c` PASS) | `docs/README.md` |

---

## 4. Verified Live Testnet Registry (`config/testnet.json`)

- **Network:** Stellar Testnet (`Test SDF Network ; September 2015`, Protocol `30`)
- **`MuxFlowTreasury`:** `CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ` (`14.55 KB` WASM)
- **`MockYieldVault`:** `CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW` (`10.52 KB` WASM)
- **Live Blend Testnet V2 Pool:** `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`
- **Testnet `USDT0` SAC:** `CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO`

---

## 5. Key API Endpoints (`apps/web/src/app/api/`)

- `GET /api/treasury` — Live Soroban RPC readout of `MuxFlowTreasury`, Blend Testnet V2 `bToken` collateral, and `MockYieldVault`.
- `GET / POST /api/invoices` — Lists synced invoices / mints zero-rent deterministic `W...` invoice + QR code.
- `GET /api/pos/status/[id]` — Compact (~120-byte) status endpoint for Counter POS & ESP32 OLED/E-Ink displays.
- `POST /api/demo-pay` — Ephemeral Friendbot-funded live Testnet `pay_invoice(W...)` transaction for zero-friction evaluation.
- `GET /api/reconciler` — Topic-filtered Soroban RPC `getEvents` CAP-84 `to_muxed_id` stream.
- `GET / POST /api/webhooks` — Double-entry ERP webhook generator (`Jurnal Mekari`, `Xero`, `QuickBooks`, `Canonical`) + constant-time HMAC-SHA256 verification.
- `GET /api/compat/probe` — Allowlisted HTTPS Soroban RPC Protocol 30 `W...` simulation probe.
