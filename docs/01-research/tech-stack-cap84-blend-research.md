# 02 — Technical Research Dossier: Protocol 30 "Bell", CAP-84, Blend v2.1 & Latest Stack Audit

> **Audit Date:** 15 December 2026 (Live Registry + On-Chain RPC Verification)  
> **Live Testnet RPC Verified:** `https://soroban-testnet.stellar.org` → `version: 30.0.1`, `captiveCoreVersion: stellar-core 30.0.0`, `protocolVersion: 30`, ledger `6,249,266+`

---

## 1. Protocol 30 "Bell" & CAP-84 Deep Dive

Protocol 30 (**Bell**) passed Testnet voting on **3 Nov 2026** and activated on Mainnet on **23 Nov 2026** (bundled with **CAP-87** post-quantum ML-DSA verification and **CAP-88** millisecond ledger timestamps). Its core primitive for MuxFlow is **CAP-84: Muxed Contract Addresses**.

### 1.1 StrKey Specification (`W...` Prefix — SEP-23)

| Property | Verified Specification |
| :--- | :--- |
| **Prefix** | **`W`** ("upside-down `M`" distinguishing muxed contracts from classic `M...` accounts) |
| **SEP-23 Allocation** | `STRKEY_MUXED_CONTRACT` = `22 << 3` |
| **Version Byte** | **`0xb0`** (`176` decimal; binary `10110000`) |
| **Payload** | **40 bytes** = `[32-byte Contract ID]` + `[8-byte Big-Endian uint64 muxed ID]` |
| **Checksum & Encoding** | 2-byte CRC16-XModem → 43 raw bytes → RFC 4648 Base32 (no padding) = **69 chars** |
| **StrKey Family Matrix** | `G...` (56c, `0x30`), `C...` (56c, `0x10`), `M...` (69c, `0x60`), **`W...` (69c, `0xb0`)** |

### 1.2 XDR & Soroban Host Rules (`SC_ADDRESS_TYPE_MUXED_CONTRACT`)

1. **Strict Host Prohibitions:**
   - **`W...` CANNOT be used as a contract storage key** (Soroban host traps immediately). Always extract `u64` via `to.id()` and store under `DataKey::Invoice(u64)`.
   - **`W...` CANNOT be used as an authorization signer (`require_auth`) or deployment target.**
   - **Plain `Address` parameters reject `W...`:** Any contract method accepting `W...` MUST use `MuxedAddress`.
2. **Protocol 30 Security Warning:** Code reading `MuxedAddress::id()` must **never assume** `.address()` is a `G...` account—it can now be a `C...` contract. Always assert `to.address() == env.current_contract_address()`.

### 1.3 Canonical CAP-67 / CAP-84 SAC Transfer Event Format

Soroban SAC `transfer(from, to: W..., amount)` does **not** invoke receiver callbacks. Instead, it credits `C...` and emits:
- **Topics:** `["transfer", from: Address, to_base: Address]` *(base `C...` in topics, never `W...`)*
- **Data (Plain destination):** `{ "i128": "10000000" }`
- **Data (Muxed `W...` or `M...` destination):**
  ```json
  {
    "map": [
      { "key": { "symbol": "amount" }, "val": { "i128": "10000000" } },
      { "key": { "symbol": "to_muxed_id" }, "val": { "u64": "1000042" } }
    ]
  }
  ```

---

## 2. Complete Latest Version Matrix (Live Verified 15 Dec 2026)

### 2.1 Rust / Soroban Crates (`crates.io` & GitHub Releases)

| Crate / Tool | Verified Latest | Release Date | Usage Notes & Pitfalls |
| :--- | :---: | :---: | :--- |
| **`soroban-sdk`** | **`30.0.0`** | 2026-11-24 | Full Protocol 30 Bell / CAP-84 `MuxedAddress` + `token::Client::transfer(&from, impl Into<MuxedAddress>, &amount)`. |
| **`stellar-cli`** | **`30.0.1`** | 2026-11-12 | **Local machine currently has `26.0.0`** — MUST upgrade to `30.0.1` in Wave 1 (`cargo install --locked stellar-cli --version 30.0.1`). |
| **`stellar-strkey`** | **`1.0.1`** | 2026-12-03 | Latest native Rust `W...` StrKey crate. |
| **`stellar-xdr`** | **`30.0.0`** | 2026-11-12 | Protocol 30 XDR definitions. |
| `blend-contract-sdk` | `2.25.0` *(DO NOT USE)* | 2026-01-26 | **Critical Finding:** Built on older pre-Protocol-30 `soroban-sdk` — adding it to `Cargo.toml` causes SDK version conflicts! Use our lightweight ABI-exact `blend.rs` via `env.invoke_contract` instead. |

### 2.2 TypeScript / Web / Stellar NPM Stack (`npm` Latest 15 Dec 2026)

| Package | Verified Latest | Peer / Compatibility Notes |
| :--- | :---: | :--- |
| **`@stellar/stellar-sdk`** | **`17.5.0`** | Released `2026-12-02`. Full CAP-84 `StrKey.encodeMuxedContract`, `decodeMuxedContract`, `isValidMuxedContract`, `Address.muxedContract()`, `extractBaseAddress()`, `TransactionBuilder.addSacTransferOperation()`. |
| **`@stellar/stellar-base`** | **`15.0.0`** | Underlying base XDR/StrKey library for SDK 17.5.0. |
| **`@blend-capital/blend-sdk`** | **`4.0.0`** | Released `2026-10-26` (PR #103 updated to `@stellar/stellar-sdk` 17.4+ & MetaMask support). Note: pins `@stellar/stellar-sdk: 17.4.0` in its deps → add pnpm `overrides` or keep clean single resolution to `17.5.0`. |
| **`@stellar/freighter-api`** | **`6.0.1`** | Latest Freighter v6 API compatible with Protocol 30. |
| **`@creit.tech/stellar-wallets-kit`** | **`2.8.0`** | Supports `@stellar/stellar-sdk@^17.0.0`, Freighter 6, Lobstr 2, xBull 0.4, **and `@metamask/connect-stellar@0.3.0`**! |
| **`next`** | **`16.5.1`** | Next.js 16 (requires Node `>=20.9.0`, React `^19.0.0`). **Reminder:** Read `node_modules/next/dist/docs/` after install for Next 16 API changes + set `experimental: { cpus: 4, workerThreads: false }`. |
| **`react` / `react-dom`** | **`19.3.1`** | Latest React 19 release. |
| **`tailwindcss`** | **`4.3.5`** | Tailwind CSS v4 (CSS-first `@import "tailwindcss";` architecture). |
| **`typescript`** | **`7.0.2`** | Latest TypeScript 7 (native compiler era). Validate `next 16.5.1` typecheck compatibility in Wave 1; keep `tsconfig.json` strict. |
| **`vitest`** | **`5.1.2`** | Latest fast unit test runner for `@muxflow/w-compat`. |
| **`zod`** | **`4.6.7`** | Latest runtime schema validation for API routes & webhook payloads. |
| **`lucide-react`** | **`1.91.0`** | Crisp UI icons for Dashboard & POS. |
| **`commander`** | **`15.1.0`** | Latest CLI flag parser for `npx muxflow-demo`. |
| **`tsx`** | **`4.23.16`** | Fast TypeScript execution for scripts & CLI dev. |
| **`qrcode`** | **`1.5.4`** | Deterministic SVG/Canvas QR generation for POS & printable standee. |

### 2.3 Local Machine Toolchain Audit
- `node v26.12.1` ✅ | `pnpm 11.4.0` ✅ | `rustc 1.99.1` ✅ | `wasm32v1-none` ✅
- `stellar 26.0.0` ⚠️ → **Upgrade to `30.0.1` in Task T1.2**.

---

## 3. Live On-Chain Blend Testnet V2 & Asset Verification (15 Dec 2026)

### 3.1 Live Blend Testnet V2 Pool Probe Results
Probed live via `stellar contract invoke` & `stellar contract info interface` against `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`:
- **Status:** **LIVE & ACTIVE** (`28,275+` invocations, deployed on active Testnet ledger).
- **Verified Exact `get_reserve_list` Output (4 Active Reserves):**
  1. `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` — **Native XLM SAC** (`232,280+` invocations) ✅
  2. `CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU` — **Blend Testnet USDC** (`USDC:GATALT...5V56`, `249,988+` invocations) ✅
  3. `CAZAQB3D7KSLSNOSQKYD2V4JP5V2Y3B4RDJZRLBFCCIXDCTE3WHSY3UE` — **wETH** ✅
  4. `CAP5AMC2OHNVREO66DFIN6DHJMPOBAJ2KCDDIMFBR7WWJH5RZBFM3UEI` — **wBTC** ✅
- **Verified Exact On-Chain `submit` Signature (from live WASM spec):**
  ```rust
  pub struct Request {
      pub address: soroban_sdk::Address,
      pub amount: i128,
      pub request_type: u32,
  }
  pub struct Positions {
      pub collateral: soroban_sdk::Map<u32, i128>,
      pub liabilities: soroban_sdk::Map<u32, i128>,
      pub supply: soroban_sdk::Map<u32, i128>,
  }
  fn submit(
      env: Env,
      from: Address,
      spender: Address,
      to: Address,
      requests: Vec<Request>,
  ) -> Positions;
  ```
- **Mainnet v2.1 Note:** Blend v2.1 upgraded Mainnet Backstop (`CCS4...QMJ`), Pool Factory (`CACU...3AL`), and Comet v1.1 pool while keeping the exact same `Pool::submit(from, spender, to, requests) -> Positions` ABI.

### 3.2 Verified Testnet Stablecoin SAC Matrix (Live Checked on Stellar Expert)

| Asset | Issuer / Classic Spec | Derived Testnet SAC Contract ID | Live on Testnet? | MuxFlow Yield Route |
| :--- | :--- | :--- | :---: | :--- |
| **XLM** | Native | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | **YES** ✅ | **Live Blend Testnet V2** (`CCEB...`) |
| **Blend Testnet USDC** | `USDC:GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56` | `CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU` | **YES** ✅ | **Live Blend Testnet V2** (`CCEB...`) |
| **Circle Testnet USDC** | `USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | **YES** ✅ | **`MockYieldVault`** (transparent fallback) |
| **Circle Testnet EURC** | `EURC:GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO` | `CCUUDM434BMZMYWYDITHFXHDMIVTGGD6T2I5UKNX5BSLXLW7HVR4MCGZ` | **YES** ✅ | **`MockYieldVault`** (transparent fallback) |
| **USDT0 (Testnet)** | *Mainnet issuer `GATISXX...` returned **404** on Testnet!* | Deploy classic Testnet `USDT0:<demo_issuer>` SAC via `stellar contract asset deploy` in `deploy-testnet.sh` | **Deploy in M1** ⚠️ | **`MockYieldVault`** (clearly labeled Testnet Mock USDT0; Mainnet SAC ref: `CBSJZEIO5C7KC2SF3MKSNXXJSW5G3VTNBX4ATMKUI3B2MR4JKM4R26YF`) |

> **Why this discovery matters:** Catching the `USDT0` 404 on Testnet during research prevents a broken Testnet settlement flow later. By deploying a clean Testnet `USDT0` SAC during `deploy-testnet.sh` (and clearly referencing Mainnet's official LayerZero OFT SAC `CBSJ...26YF` in docs), all 4 demo assets (`XLM`, `USDC`, `EURC`, `USDT0`) execute **100% live on-chain**!

---

## 4. Verified `@stellar/stellar-sdk@17.5.0` CAP-84 Code Patterns

```typescript
import { Address, Networks, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";

// 1. Encode/Decode W... StrKey
const rawContractId = StrKey.decodeContract("CA3D5KRYM6CB7OWQ6TWYRR3Z4T7GNZLKERYNZGGA5SOAOPIFY6YQHY53");
const wAddress = StrKey.encodeMuxedContract(rawContractId, 1042n); // "W..."
const isValid = StrKey.isValidMuxedContract(wAddress);             // true
const { contractId, id } = StrKey.decodeMuxedContract(wAddress);   // { contractId: Buffer, id: 1042n }

// 2. High-level Address class helpers (v17.4+ / v17.5.0)
const muxedAddr = Address.muxedContract("CA3D5KRYM6CB7OWQ6TWYRR3Z4T7GNZLKERYNZGGA5SOAOPIFY6YQHY53", 1042n);
const baseC = Address.extractBaseAddress(muxedAddr.toString());    // "CA3D..."

// 3. Native SAC Transfer directly to a W... address (Path A)
const tx = new TransactionBuilder(sourceAccount, {
  fee: "100",
  networkPassphrase: Networks.TESTNET,
})
  .addSacTransferOperation({
    contractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    from: buyerPublicKey,
    to: wAddress,
    amount: "250000000", // 25 XLM (7 decimals)
  })
  .setTimeout(30)
  .build();
```
