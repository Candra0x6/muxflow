# 05 — SDK (`@muxflow/w-compat`), ERP Webhooks & CLI (`npx muxflow-demo`) Specification

> **Owner Role:** SDK, Backend & DevEx Engineer  
> **Rubric Focus:** Elevates **Code Quality (20/20)** and **Working Product (30/30)** by delivering reusable public-good tooling and zero-friction judge verification.

---

## 1. Package 1: `@muxflow/w-compat`

A clean, typed, zero-bloat TypeScript package built on `@stellar/stellar-sdk@^17.5.0` solving the Protocol 30 Bell `W...` adoption gap across wallets, exchanges, and merchant backends.

### 1.1 Public API Surface

```typescript
export type StellarAddressKind =
  | "account"          // G... (56 chars, version 0x30)
  | "muxed_account"    // M... (69 chars, version 0x60)
  | "contract"         // C... (56 chars, version 0x10)
  | "muxed_contract"   // W... (69 chars, version 0xb0, CAP-84)
  | "invalid";

export interface DecodedMuxedContract {
  wAddress: string;           // Full 69-char W... strkey
  contractId: string;         // Base 56-char C... strkey
  invoiceId: bigint;          // Unsigned 64-bit integer (0n .. 2^64-1)
  rawContractBytes: Uint8Array;
}

export interface ValidationReport {
  input: string;
  valid: boolean;
  kind: StellarAddressKind;
  versionByte?: number;       // 0xb0 for W..., 0x10 for C..., 0x60 for M..., 0x30 for G...
  checksumValid: boolean;
  error?: string;
}

// 1. StrKey Encoding / Decoding / Validation
export function detectAddressKind(address: string): StellarAddressKind;
export function validateStellarAddress(address: string): ValidationReport;
export function encodeInvoiceAddress(contractId: string, invoiceId: bigint | number | string): string;
export function decodeInvoiceAddress(wAddress: string): DecodedMuxedContract;
export function isValidWAddress(address: string): boolean;

// 2. CAP-67 / CAP-84 SAC Event Parser
export interface ParsedSacTransferEvent {
  txHash: string;
  ledger: number;
  assetContractId: string;
  from: string;
  toBaseAddress: string;      // C... or G... from event topics
  toMuxedId: bigint | null;   // Extracted from data.map["to_muxed_id"] if CAP-84/67, else null
  derivedWAddress: string | null; // Reconstructed W... if toBaseAddress is C... & toMuxedId != null
  amount: bigint;
  isMuxed: boolean;
}

export function parseSacTransferEvent(rawEvent: unknown): ParsedSacTransferEvent | null;

// 3. Wallet & Endpoint W... Compatibility Probe
export interface WalletCompatResult {
  target: string;             // e.g. "stellar-sdk", "soroban-rpc", "freighter", "custom-validator"
  supportsWStrkey: boolean;
  supportsWSimulation: boolean;
  recommendedMode: "direct_w_transfer" | "atomic_pay_invoice" | "legacy_c_fallback";
  latencyMs: number;
  notes: string;
}

export function probeRpcWCompat(rpcUrl: string, sampleWAddress: string): Promise<WalletCompatResult>;
export function probeSdkWCompat(): WalletCompatResult;

// 4. ERP / Accounting Webhook Builder & Verifier
export interface ErpWebhookPayload {
  event: "invoice.reconciled" | "invoice.yield_supplied" | "treasury.withdrawn";
  idempotencyKey: string;     // `${invoiceId}:${txHash}`
  timestamp: string;          // ISO-8601
  network: "testnet" | "mainnet";
  invoice: {
    invoiceId: string;        // u64 as decimal string
    wAddress: string;
    treasuryContractId: string;
    assetCode: string;        // USDC | EURC | USDT0 | XLM
    assetContractId: string;
    amountRaw: string;
    amountFormatted: string;
    payer: string;
    settlementPath: "direct_w_sweep" | "atomic_pay_invoice";
  };
  yield: {
    routed: boolean;
    adapter: "blend_v2_live" | "mock_vault_fallback" | "none";
    poolAddress: string;
    estimatedApyPct?: number;
  };
  ledger: {
    sequence: number;
    txHash: string;
    explorerUrl: string;
  };
  accountingEntries: Array<{
    account: string;          // e.g. "1110-Blend-Yield-Treasury", "1200-Accounts-Receivable"
    debit: string;
    credit: string;
    currency: string;
  }>;
}

export function buildErpWebhookPayload(input: BuildWebhookInput): ErpWebhookPayload;
export function signWebhookPayload(payload: string, secret: string, timestamp?: number): {
  signature: string;          // t=<ts>,v1=<hex_hmac_sha256>
  timestamp: number;
};
export function verifyWebhookSignature(payload: string, header: string, secret: string, toleranceSec?: number): boolean;
```

### 1.2 Mandatory Unit Test Suite (`packages/w-compat/tests/`)

| Suite | Test Cases |
| :--- | :--- |
| **`strkey.test.ts`** | Round-trip `C... + 0n`, `C... + 1n`, `C... + 999999999n`, `C... + (2n**64n - 1n)` (max `u64`); reject negative / `2n**64n` overflow; reject corrupted CRC16 checksum; distinguish `W...` vs `C...` vs `M...` vs `G...`; verify `0xb0` version byte; reject passing `G...` or `M...` into `encodeInvoiceAddress`. |
| **`events.test.ts`** | Parse CAP-84 `Map { amount, to_muxed_id }` XDR/RPC event and reconstruct `W...`; parse legacy plain `i128` transfer event with `toMuxedId: null`; ignore non-transfer events safely. |
| **`webhook.test.ts`** | Validate double-entry accounting debit == credit invariant; HMAC-SHA256 sign/verify happy path, tampered body rejection, expired timestamp replay rejection. |

---

## 2. ERP / Accounting Webhook Templates (`packages/w-compat/templates/`)

Ship ready-to-use webhook adapter templates (explicitly called out in `core-ide.md` to maximize Code Quality):
1. `templates/xero-invoice-paid.json` — Maps `ErpWebhookPayload` to Xero `Payments` API format.
2. `templates/quickbooks-payment.json` — Maps to QuickBooks Online `Payment` object.
3. `templates/jurnal-mekari-id.json` — Indonesian SME accounting format (ties directly to our **Budi, Central Java Coffee Exporter** persona!).
4. `templates/express-webhook-receiver.ts` — Copy-paste 30-line Express/Node receiver demonstrating `verifyWebhookSignature` + idempotent processing.

---

## 3. Package 2: `npx muxflow-demo` (Judge Clone-and-Run CLI)

### 3.1 Goal
Any remote judge can run **one command** with zero `.env` setup and watch **real Protocol 30 CAP-84 `W...` reconciliation + Blend yield** happen live on Stellar Testnet in **under 30 seconds**.

### 3.2 Exact CLI Flow (`npx muxflow-demo [--asset xlm|usdc|eurc] [--path both|direct|atomic] [--mock-vault]`)

```text
╔══════════════════════════════════════════════════════════════╗
║  MuxFlow — CAP-84 (W...) Single-Contract Settlement Demo     ║
║  Stellar Protocol 30 "Bell" + Blend v2.1 Auto-Yield          ║
╚══════════════════════════════════════════════════════════════╝

[1/6] Loading deployed MuxFlowTreasury on Stellar Testnet...
      Treasury Contract (C...): C...XXXX (1 single contract)
      Yield Adapter (XLM):      LIVE Blend Testnet V2 (CCEB...4HGF)

[2/6] Generating 3 deterministic CAP-84 W... invoice addresses (ZERO deploy cost):
      • INV #1001 (Budi Coffee - Rotterdam PO-881) → W...AAAA (verified 0xb0 CRC16 ✓)
      • INV #1002 (Budi Coffee - Hamburg PO-882)   → W...BBBB (verified 0xb0 CRC16 ✓)
      • INV #1003 (Budi Coffee - Zurich PO-883)    → W...CCCC (verified 0xb0 CRC16 ✓)

[3/6] Funding ephemeral Testnet buyer keypair via Friendbot...
      Buyer Account (G...): G...YYYY (10,000 XLM funded ✓)

[4/6] Executing LIVE Testnet payments to all 3 W... addresses:
      • INV #1001 → Direct SAC transfer(buyer → W...AAAA, 25 XLM)  [TX: https://stellar.expert/...]
      • INV #1002 → Atomic pay_invoice(buyer → W...BBBB, 40 XLM)   [TX: https://stellar.expert/...]
      • INV #1003 → Atomic pay_invoice(buyer → W...CCCC, 35 XLM)   [TX: https://stellar.expert/...]

[5/6] Verifying CAP-84 transfer events & Path A Reconciler sweep...
      ✓ Parsed native SAC event `to_muxed_id = 1001` from Soroban RPC getEvents
      ✓ Swept INV #1001 on-chain via reconcile_and_sweep(1001) [TX: https://stellar.expert/...]
      ✓ Queried MuxFlowTreasury::get_invoice(1001..1003) → ALL 3 PAID & YIELDING

[6/6] Verifying Yield & ERP Webhook Output...
      ✓ Blend Testnet V2 Pool balance increased by +100.00 XLM [LIVE BLEND V2]
      ✓ Generated HMAC-SHA256 signed ERP reconciliation webhook (verified ✓)
      ✓ Total contracts deployed for 3 invoices: 1 (0 stroops per-invoice rent)
```

### 3.3 Judge Resilience Features
- **Zero-secret execution:** Uses our pre-deployed Testnet `MuxFlowTreasury` address baked into CLI defaults (overridable via `--contract`), funds a fresh buyer account via Friendbot, and uses a dedicated Testnet Demo Relayer endpoint (or allows running Path B atomic completely self-signed by the ephemeral buyer keypair even if the web API is offline!).
- **Automatic `--mock-vault` flag:** If Blend Testnet pool has temporary reserve caps or judge selects `--asset eurc`, CLI smoothly demonstrates the `MockYieldVault` adapter and prints a clear transparency notice.
