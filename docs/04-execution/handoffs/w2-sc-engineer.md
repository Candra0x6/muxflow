## HANDOFF PACKET: [sc-engineer] → [qa-auditor, sdk-engineer, fe-engineer, pm-lead]
- **Ticket(s):** T2.1, T2.2, T2.3, T2.4 (EPIC-2: Soroban Smart Contracts — `soroban-sdk 30.0.0`)
- **Status:** `READY_FOR_GATE` *(Pending Gate G2 `qa-auditor` sign-off)*
- **Workspace / Branch:** `main` (`contracts/**`, `scripts/deploy-testnet.sh`, `config/testnet.json`)
- **Timestamp (UTC):** 2026-12-14T18:10:47Z

---

### 1. Files Created / Modified
- `contracts/mock-yield-vault/Cargo.toml`, `src/lib.rs`, `src/test.rs` — Blend-ABI-identical fallback vault (`submit`, `get_positions`, `get_position`, `fund_yield_buffer`, `get_apy_bps`, `get_yield_buffer`)
- `contracts/muxflow-treasury/Cargo.toml`, `src/{lib.rs,storage.rs,types.rs,error.rs,blend.rs,test.rs}` — CAP-84 dual-path settlement treasury with strict `u64` storage keying (zero `MuxedAddress` keys) and Blend v2.1 auto-yield adapter
- `scripts/deploy-testnet.sh` — Reproducible Testnet deploy, Testnet USDT0 SAC creation, asset route wiring, and live smoke-test verification script
- `config/testnet.json` — Updated with live deployed Contract IDs, admin/relayer/demo keys, and 10 verified Stellar Testnet TX hashes

---

### 2. Published Interfaces & Artifacts (Downstream Contract)

#### Deployed Contracts on Stellar Testnet (`Test SDF Network ; September 2015`)
| Contract | Testnet Contract ID | WASM Size | Explorer |
| :--- | :--- | :---: | :--- |
| **`MuxFlowTreasury`** | `CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ` | `14.55 KB` (< 64 KB) | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ) |
| **`MockYieldVault`** | `CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW` | `10.52 KB` (< 64 KB) | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW) |
| **Testnet Mock `USDT0` SAC** | `CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO` | SAC | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO) |

- **Admin Public Key:** `GDET4M4I5JDX5LHACSGXCNGQHF4B7KB37GA72DXD2BUU2HT4NTQFPKMD`
- **Relayer Public Key:** `GCUTFNWTONKYGWVD43FYIKVPFGTFJ3IYRIQTB656XYGC57GDH2DIWH2Y`
- **Demo Buyer Public Key:** `GBFFEWMQD5OCX7BL3TBNZ5K25W5TCEAOVTJNEPPXOYZCTF2W6EP7FVS3`

#### Verified Live Testnet TX Hashes (`config/testnet.json`)
| Action | TX Hash | Stellar Expert |
| :--- | :--- | :--- |
| Deploy `MockYieldVault` | `faf968dd3b21452e102cc63f7287d6d0efafc29457d6624e91c65113eff110c5` | [View TX](https://stellar.expert/explorer/testnet/tx/faf968dd3b21452e102cc63f7287d6d0efafc29457d6624e91c65113eff110c5) |
| Deploy `MuxFlowTreasury` | `451880bb1724a830366cb98f2908925bc3a02549e99fe23cd3ce8115eb436a6e` | [View TX](https://stellar.expert/explorer/testnet/tx/451880bb1724a830366cb98f2908925bc3a02549e99fe23cd3ce8115eb436a6e) |
| Deploy Testnet `USDT0` SAC | `82a4c8738a555cf4990b13121fab736ed706c4e2c0ec46754d2ba6fe34af9624` | [View TX](https://stellar.expert/explorer/testnet/tx/82a4c8738a555cf4990b13121fab736ed706c4e2c0ec46754d2ba6fe34af9624) |
| Configure Asset Routes | `de11b47d26f199261fab9fe4a83dae7d13c6443da5a7cf7f736c20a5809d1c76` | [View TX](https://stellar.expert/explorer/testnet/tx/de11b47d26f199261fab9fe4a83dae7d13c6443da5a7cf7f736c20a5809d1c76) |
| **Path B:** Atomic `pay_invoice` + Live Blend V2 Supply (XLM) | `e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13` | [View TX](https://stellar.expert/explorer/testnet/tx/e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13) |
| **Path A:** Direct SAC `transfer(from, W..., amount)` | `6e94f92881874636dfe1101fb1a03548916fd6fd53a87e3a55a430d7a96629a6` | [View TX](https://stellar.expert/explorer/testnet/tx/6e94f92881874636dfe1101fb1a03548916fd6fd53a87e3a55a430d7a96629a6) |
| **Path A:** `reconcile_and_sweep(invoice_id)` → Yield | `21c75ed31bff6d0b40c003ef05f0e8f883d4dd5c56a44ea772a35312c574f012` | [View TX](https://stellar.expert/explorer/testnet/tx/21c75ed31bff6d0b40c003ef05f0e8f883d4dd5c56a44ea772a35312c574f012) |
| **Path B:** `USDT0` `pay_invoice` → `MockYieldVault` | `1cb8106723a93bd9769ced236d5f5a3aaebe77606c80dd70eeba9f10195ceeb0` | [View TX](https://stellar.expert/explorer/testnet/tx/1cb8106723a93bd9769ced236d5f5a3aaebe77606c80dd70eeba9f10195ceeb0) |
| `withdraw_yield` (Live Blend V2 Principal + Yield) | `a60bc14956df98fee2468a84c8257409e4a579e945be9270e020da917c62a933` | [View TX](https://stellar.expert/explorer/testnet/tx/a60bc14956df98fee2468a84c8257409e4a579e945be9270e020da917c62a933) |

#### Exported Contract Methods
- **`MuxFlowTreasury`:** `__constructor`, `set_asset_route`, `set_relayer`, `register_invoice`, `pay_invoice`, `reconcile_and_sweep`, `reconcile_as_admin`, `withdraw_yield`, `withdraw_idle`, `get_invoice`, `get_asset_route`, `get_asset_stats`, `get_treasury_summary`
- **`MockYieldVault`:** `__constructor`, `submit`, `get_positions`, `get_position`, `fund_yield_buffer`, `get_apy_bps`, `get_yield_buffer`

---

### 3. Verification Evidence (Reported by `sc-engineer` — Pending `qa-auditor` Audit)
- `cargo test --workspace` → **16/16 tests passed** (covering `SC-01..SC-10` + `MockYieldVault` suite)
- `stellar contract build` → `muxflow_treasury.wasm` **14.55 KB** · `mock_yield_vault.wasm` **10.52 KB** (both well under 64 KB limit)
- `bash scripts/deploy-testnet.sh` → Live Testnet deployment, Blend V2 supply + withdraw, Path A & Path B settlement, and MockYieldVault USDT0 routing verified on-chain

---

### 4. Known Caveats / Notes for Downstream (Wave 3 & Gate G2)
- **`qa-auditor`:** Verify zero `MuxedAddress` storage keys, checked arithmetic, on-chain unallocated balance solvency check in `reconcile_inner`, and auth boundaries on `reconcile_and_sweep`, `reconcile_as_admin`, `withdraw_yield`, `withdraw_idle`, and `set_asset_route`.
- **`sdk-engineer` (CLI) & `fe-engineer` (Web/POS):** Consume live Contract IDs & SACs directly from `config/testnet.json`. `XLM` & `USDC_BLEND` route to `[LIVE BLEND V2]`; `USDC_CIRCLE`, `EURC`, and `USDT0` route to `[MOCK VAULT]`.
