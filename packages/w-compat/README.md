# `@muxflow/w-compat`

> **Protocol 30 "Bell" CAP-84 (`W...`) Compatibility Toolkit for Stellar Developers.**

`@muxflow/w-compat` is a lightweight, strongly typed TypeScript library helping wallets, anchors, payment gateways, and Soroban dApps safely adopt **CAP-84 Muxed Contract Addresses (`W...`, SEP-23 version byte `0xb0`)** without breaking legacy users or accounting pipelines.

- **Strict CAP-84 StrKey Validation & Codec** (`W...` / `C...` / `M...` / `G...`) with canonical RFC 4648 Base32, CRC16-XModem checksum verification, and strict `u64` (`0n .. 2^64 - 1`) invoice ID enforcement.
- **CAP-67 / CAP-84 SAC `transfer` Event Parser** supporting `xdr.ScVal`, base64 XDR, Soroban RPC JSON ScVal, and native objects—extracting `data.map["to_muxed_id"]` and reconstructing the deterministic `W...` address.
- **Wallet & Soroban RPC Compatibility Probe** (`WALLET_COMPAT_MATRIX`, zero-network `probeSdkWCompat`, and live `probeRpcWCompat`) so checkout UIs automatically choose between Direct `W...` transfer, Atomic `pay_invoice`, and `C...` legacy fallback.
- **HMAC-SHA256 Signed, Double-Entry Balanced ERP Webhooks** with Zod schema validation, exact 18-decimal `BigInt` `sum(debit) === sum(credit)` verification, constant-time `crypto.timingSafeEqual`, replay protection, and ready-to-use templates for **Xero**, **QuickBooks**, **Jurnal Mekari**, and **Express/Node.js**.

---

## Installation

Inside the MuxFlow monorepo:

```bash
pnpm install
pnpm --filter @muxflow/w-compat build
```

When consumed as a package (requires Node.js `>= 20.9.0` and `@stellar/stellar-sdk >= 17.5.0`):

```bash
pnpm add @muxflow/w-compat @stellar/stellar-sdk
```

Subpath exports are available if you want to tree-shake individual modules:
- `@muxflow/w-compat` *(full barrel export)*
- `@muxflow/w-compat/strkey`
- `@muxflow/w-compat/events`
- `@muxflow/w-compat/wallet-probe`
- `@muxflow/w-compat/webhook`

---

## API Reference & Usage Examples

### 1. CAP-84 StrKey Codec & Validation (`strkey`)

Exports:
- `U64_MAX`, `STRKEY_VERSION_BYTES` (`account: 0x30`, `muxed_account: 0x60`, `contract: 0x10`, `muxed_contract: 0xb0`)
- `normalizeInvoiceId(invoiceId: bigint | number | string): bigint`
- `detectAddressKind(address: string): StellarAddressKind` (`"account" | "muxed_account" | "contract" | "muxed_contract" | "invalid"`)
- `validateStellarAddress(address: string): ValidationReport`
- `encodeInvoiceAddress(contractId: string, invoiceId: bigint | number | string): string`
- `decodeInvoiceAddress(wAddress: string): DecodedMuxedContract`
- `isValidWAddress(address: string): boolean`
- `extractContractId(address: string): string`

```ts
import {
  decodeInvoiceAddress,
  detectAddressKind,
  encodeInvoiceAddress,
  extractContractId,
  isValidWAddress,
  validateStellarAddress,
} from "@muxflow/w-compat";

const treasuryContractId =
  "CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ";

// Encode deterministic 69-char W... address (version byte 0xb0) for Invoice #1042
const wAddress = encodeInvoiceAddress(treasuryContractId, 1042n);
// => "WA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3CAAAAAAAAAAECJOLI"

isValidWAddress(wAddress); // true
detectAddressKind(wAddress); // "muxed_contract"
extractContractId(wAddress); // "CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ"

const report = validateStellarAddress(wAddress);
// => { input: "WA5J...", valid: true, kind: "muxed_contract", versionByte: 0xb0, checksumValid: true }

const decoded = decodeInvoiceAddress(wAddress);
// => { wAddress, contractId: "CA5J...", invoiceId: 1042n, rawContractBytes: Uint8Array(32) }
```

> **Strict `u64` safety:** `encodeInvoiceAddress` rejects negative numbers, values `> 18446744073709551615n`, non-integers, non-safe JS numbers (`> Number.MAX_SAFE_INTEGER`), and malformed numeric strings.

---

### 2. CAP-67 / CAP-84 SAC Transfer Event Parser (`events`)

Exports:
- `parseSacTransferEvent(rawEvent: unknown): ParsedSacTransferEvent | null`

Parses both legacy scalar `i128` SAC `transfer` events and Protocol 30 CAP-84 `Map { amount: i128, to_muxed_id: u64 }` events from Soroban RPC `getEvents` responses (`xdr.ScVal`, base64 XDR, JSON ScVal, or native JS objects). Automatically rejects non-transfer events and non-positive amounts (`<= 0n`), and reconstructs `derivedWAddress` whenever `toBaseAddress` is a `C...` contract.

```ts
import { parseSacTransferEvent } from "@muxflow/w-compat";

// Pass any raw event from Soroban RPC server.getEvents(...)
const parsed = parseSacTransferEvent(rawRpcEvent);

if (parsed && parsed.isMuxed) {
  console.log({
    txHash: parsed.txHash,
    ledger: parsed.ledger,
    assetContractId: parsed.assetContractId,
    from: parsed.from,
    toBaseAddress: parsed.toBaseAddress, // C... base contract ID
    toMuxedId: parsed.toMuxedId,         // e.g. 1042n
    derivedWAddress: parsed.derivedWAddress, // reconstructed W... StrKey
    amount: parsed.amount,               // stroops (bigint > 0n)
  });
}
```

---

### 3. Wallet & Soroban RPC Compatibility Probe (`wallet-probe`)

Exports:
- `WALLET_COMPAT_MATRIX` — Curated Protocol 30 CAP-84 readiness profiles for `freighter`, `lobstr`, `xbull`, `metamask_stellar_snap`, and `legacy_wallet`
- `recommendSettlementMode(compat)` — Returns `"direct_w_transfer" | "atomic_pay_invoice" | "legacy_c_fallback"`
- `probeSdkWCompat(): WalletCompatResult` — Zero-network self-test verifying loaded `@stellar/stellar-sdk` `W...` StrKey round-trip, `Address` ScVal conversion, and `addSacTransferOperation` XDR serialization
- `probeRpcWCompat(rpcUrl: string, sampleWAddress: string, opts?: ProbeRpcOptions): Promise<WalletCompatResult>` — Live Protocol 30 Soroban RPC probe verifying `getLatestLedger` protocol version and `SC_ADDRESS_TYPE_MUXED_CONTRACT` simulation support

```ts
import {
  WALLET_COMPAT_MATRIX,
  encodeInvoiceAddress,
  probeRpcWCompat,
  probeSdkWCompat,
} from "@muxflow/w-compat";

// 1. Check loaded @stellar/stellar-sdk capabilities locally (0 network calls)
const sdkCheck = probeSdkWCompat();
console.log(sdkCheck.recommendedMode); // "direct_w_transfer"

// 2. Inspect curated wallet routing behavior
console.log(WALLET_COMPAT_MATRIX.freighter.recommendedMode); // "direct_w_transfer"
console.log(WALLET_COMPAT_MATRIX.lobstr.recommendedMode);    // "atomic_pay_invoice"
console.log(WALLET_COMPAT_MATRIX.legacy_wallet.recommendedMode); // "legacy_c_fallback"

// 3. Probe a live Soroban RPC endpoint for Protocol 30 CAP-84 simulation support
const sampleW = encodeInvoiceAddress(
  "CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ",
  1001n,
);
const rpcCheck = await probeRpcWCompat(
  "https://soroban-testnet.stellar.org",
  sampleW,
  { timeoutMs: 8000 },
);
console.log(rpcCheck);
// => { target: "soroban-rpc", supportsWStrkey: true, supportsWSimulation: true, recommendedMode: "direct_w_transfer", ... }
```

> **Security Note:** When calling `probeRpcWCompat` inside a server-side HTTP endpoint, always validate `rpcUrl` against an explicit HTTPS allowlist of trusted Stellar RPC endpoints to prevent SSRF.

---

### 4. Signed Double-Entry ERP Webhooks (`webhook`)

Exports:
- `AccountingEntrySchema`, `ErpWebhookPayloadSchema` (Zod schemas enforcing exact 18-decimal `BigInt` double-entry balance `sum(debit) === sum(credit)` per currency and `wAddress` ↔ `treasuryContractId + invoiceId` consistency)
- `formatTokenAmount(amountRaw: bigint | string, decimals?: number): string`
- `buildErpWebhookPayload(input: BuildWebhookInput): ErpWebhookPayload`
- `signWebhookPayload(payload: string, secret: string, timestamp?: number): { signature: string; timestamp: number }`
- `verifyWebhookSignature(payload: string, header: string, secret: string, toleranceSec?: number, nowSec?: number): boolean`

```ts
import {
  buildErpWebhookPayload,
  signWebhookPayload,
  verifyWebhookSignature,
} from "@muxflow/w-compat";

const payload = buildErpWebhookPayload({
  event: "invoice.yield_supplied",
  network: "testnet",
  invoiceId: 1042n,
  treasuryContractId: "CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ",
  assetCode: "XLM",
  assetContractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  amountRaw: 50_000_000n, // 5.0000000 XLM
  payer: "GD4JNMKZ54KABZXLAAIYIVVMRIOICQC6RLK43P7DVR6O35XTB37Z6OB3",
  settlementPath: "atomic_pay_invoice",
  yield: {
    routed: true,
    adapter: "blend_v2_live",
    poolAddress: "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF",
    estimatedApyPct: 5.4,
  },
  ledger: {
    sequence: 6249856,
    txHash: "45fae98c777a91081b79fae35bf653d5078ea323254b049f3e26b97594f5b395",
  },
});

const rawBody = JSON.stringify(payload);
const secret = "whsec_replace_with_env_secret";

// Sender signs with Stripe-style header: "t=<unix_seconds>,v1=<hex_hmac_sha256>"
const { signature } = signWebhookPayload(rawBody, secret);

// Receiver verifies with constant-time crypto.timingSafeEqual + 300s replay window
const isValid = verifyWebhookSignature(rawBody, signature, secret, 300);
console.log({ isValid, idempotencyKey: payload.idempotencyKey });
```

---

## ERP Integration Templates

Ready-to-use accounting payload templates and a complete webhook receiver are bundled in [`packages/w-compat/templates/`](templates/):

| Template File | Purpose |
| :--- | :--- |
| [`templates/xero-invoice-paid.json`](templates/xero-invoice-paid.json) | Xero-compatible invoice settlement & yield treasury journal mapping |
| [`templates/quickbooks-payment.json`](templates/quickbooks-payment.json) | QuickBooks Online payment reconciliation & chart-of-accounts payload |
| [`templates/jurnal-mekari-id.json`](templates/jurnal-mekari-id.json) | Jurnal Mekari (Indonesia exporter accounting) double-entry settlement mapping |
| [`templates/express-webhook-receiver.ts`](templates/express-webhook-receiver.ts) | Minimal Node.js/HTTP receiver showing raw-body HMAC verification, `ErpWebhookPayloadSchema` validation, and `idempotencyKey` deduplication |

---

## Running Unit Tests & Typechecks

```bash
# Run all 22 Vitest unit tests across strkey, events, wallet-probe, and webhook suites
pnpm --filter @muxflow/w-compat test

# Run strict TypeScript typecheck
pnpm --filter @muxflow/w-compat typecheck

# Compile ESM + .d.ts output to dist/
pnpm --filter @muxflow/w-compat build
```

---

## License

MIT — Built by **MuxFlow Contributors** (`dev@muxflow.org`).
