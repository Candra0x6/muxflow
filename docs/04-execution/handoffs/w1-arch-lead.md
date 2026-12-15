## HANDOFF PACKET: [arch-lead] → [sc-engineer, sdk-engineer, coordinator, pm-lead]
- **Ticket(s):** T1.1, T1.2, T1.3, T1.4 (EPIC-1: Monorepo & Protocol 30 Toolchain Setup)
- **Status:** `READY_FOR_GATE` → **GATE G1 PASSED**
- **Workspace / Branch:** `main` (commit `584b923127cfb75cfb5640cc517099ea57e419b0`)
- **Timestamp (UTC):** 2026-12-14T17:56:51Z

---

### 1. Files Created / Modified
- `.gitignore`, `LICENSE` (MIT) — clean hackathon git history (Dec 14+ baseline, author `MuxFlow Contributors <dev@muxflow.org>`)
- `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json` — pnpm `11.4.0` monorepo with `typescript@7.0.2`, `vitest@5.1.2`, `tsx@4.23.16`, and RAM-safe `--workspace-concurrency=2`
- `Cargo.toml` — Cargo workspace pinning `soroban-sdk = "30.0.0"` with size-optimized release profile (`opt-level = "z"`, `overflow-checks = true`, `lto = true`)
- `contracts/muxflow-treasury/{Cargo.toml,src/lib.rs}` — crate stub ready for Wave 2 `sc-engineer`
- `contracts/mock-yield-vault/{Cargo.toml,src/lib.rs}` — crate stub ready for Wave 2 `sc-engineer`
- `config/testnet.json` — single source of truth for Stellar Testnet Protocol 30 endpoints, Blend V2 IDs, verified SACs, and deployment/TX hash slots

---

### 2. Published Interfaces & Artifacts (Downstream Contract)

#### Stellar Testnet Protocol 30 Endpoints (`config/testnet.json`)
- **Passphrase:** `Test SDF Network ; September 2015`
- **Soroban RPC:** `https://soroban-testnet.stellar.org`
- **Horizon:** `https://horizon-testnet.stellar.org`
- **Explorer:** `https://stellar.expert/explorer/testnet`

#### Verified Blend Testnet V2 Contracts
- **Blend Pool V2:** `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`
- **Pool Factory V2:** `CDV6RX4CGPCOKGTBFS52V3LMWQGZN3LCQTXF5RVPOOCG4XVMHXQ4NTF6`
- **Backstop V2:** `CBDVWXT433PRVTUNM56C3JREF3HIZHRBA64NB2C3B2UNCKIS65ZYCLZA`

#### Verified Testnet Asset SAC Registry (`config/testnet.json`)
| Asset Key | Symbol | SAC Contract ID | Yield Route | UI/CLI Badge |
| :--- | :---: | :--- | :---: | :--- |
| `XLM` | XLM | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | `blend_v2` | `LIVE BLEND V2` |
| `USDC_BLEND` | USDC | `CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU` | `blend_v2` | `LIVE BLEND V2` |
| `USDC_CIRCLE` | USDC | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | `mock_vault` | `MOCK VAULT — TESTNET ASSET FALLBACK` |
| `EURC` | EURC | `CCUUDM434BMZMYWYDITHFXHDMIVTGGD6T2I5UKNX5BSLXLW7HVR4MCGZ` | `mock_vault` | `MOCK VAULT — TESTNET ASSET FALLBACK` |
| `USDT0` | USDT0 | *(to be deployed in Wave 2 via `deploy-testnet.sh`)* | `mock_vault` | `MOCK VAULT — TESTNET ASSET FALLBACK` |

---

### 3. Verification Evidence (Exact Commands & Outputs)
- `git log -n 1 --stat` → Commit `584b923127cfb75cfb5640cc517099ea57e419b0` (`24 files changed`, Dec 15 00:55 +0700, zero PII)
- `stellar --version` → `stellar 30.0.1 (f2a7b74175c34585f3b30a1abf42a2d41cbcc390)` · `stellar-xdr 30.0.0`
- `pnpm install` → `pnpm@11.4.0` lockfile generated cleanly (`pnpm-lock.yaml`)
- `Cargo.toml` + `config/testnet.json` → verified Protocol 30 `soroban-sdk = "30.0.0"`, Blend Testnet V2 pool reserves `[XLM, USDC, wETH, wBTC]` & `submit(from, spender, to, requests)` ABI

---

### 4. Known Caveats / Notes for Downstream (Wave 2)
- **`sc-engineer` (EPIC-2):** Populate `muxflowTreasuryContractId`, `mockYieldVaultContractId`, `assets.USDT0.sacContractId`, and all live TX hashes in `config/testnet.json` (including `blendSupplySmokeTest`, `pathADirectTransfer`, `pathAReconcileSweep`, and `pathBAtomicPayInvoice`) upon completing `T2.4`.
- **`sdk-engineer` (EPIC-3):** Import Testnet asset IDs directly from `config/testnet.json`; keep `packages/w-compat` cleanly isolated so Wave 2 runs in parallel with `sc-engineer` with zero file conflicts.
- **RAM Safety:** Wave 2 runs Rust builds (`sc-engineer`) alongside lightweight TS/Vitest (`sdk-engineer`); do not run Next.js builds until Wave 3.
