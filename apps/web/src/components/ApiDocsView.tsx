"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Loader2,
  Play,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { encodeInvoiceAddress } from "@muxflow/w-compat/strkey";
import { ASSETS, TESTNET_CONFIG } from "@/lib/config";
import {
  Badge,
  PageHead,
  Panel,
  Table,
  type BadgeTone,
} from "@/components/app/ui";
import { Cross, Square } from "@/components/arche/primitives/Square";
import { CopyButton } from "./CopyButton";

type CodeLang = "curl" | "typescript" | "rust" | "esp32";
type DocKind = "GUIDE" | "GET" | "POST" | "SDK" | "ABI" | "IOT";

interface DocParam {
  name: string;
  type: string;
  required?: boolean;
  description: string;
}

interface DocSection {
  id: string;
  group: string;
  persona: string;
  navLabel: string;
  title: string;
  kind: DocKind;
  endpoint: string;
  summary: string;
  callout?: {
    tone: "security" | "cap84" | "info";
    title: string;
    body: string;
  };
  params: DocParam[];
  responseFields: DocParam[];
  liveGetUrl?: string;
  liveGetLabel?: string;
  defaultLang?: CodeLang;
  snippets: Record<CodeLang, string>;
}

const TREASURY_ID = TESTNET_CONFIG.contracts.muxflowTreasuryId;
const BLEND_POOL_ID = TESTNET_CONFIG.contracts.blendPoolId;
const XLM_SAC = ASSETS.XLM.sacContractId;
const SAMPLE_W_1001 = encodeInvoiceAddress(TREASURY_ID, 1001n);
const SAMPLE_W_1042 = encodeInvoiceAddress(TREASURY_ID, 1042n);

const DOC_SECTIONS: DocSection[] = [
  // ── 1. Getting Started ──────────────────────────────────────────────────
  {
    id: "overview",
    group: "Getting Started",
    persona: "All Developers",
    navLabel: "Overview & Dual-Path CAP-84",
    title: "Overview & Dual-Path CAP-84 Architecture",
    kind: "GUIDE",
    endpoint: `MuxFlowTreasury · ${TREASURY_ID}`,
    summary:
      "MuxFlow uses Stellar Protocol 30 (CAP-84) muxed contract addresses (W…, SEP-23 version byte 0xb0) so one single deployed Soroban treasury contract serves up to 2⁶⁴ deterministic customer invoice addresses at 0 stroops deployment rent. Funds settle through two compatible paths—Path A (Direct W… SAC Transfer + Relayer Sweep) and Path B (Atomic pay_invoice)—and auto-route into Blend v2.1 or MockYieldVault.",
    callout: {
      tone: "cap84",
      title: "CAP-84 Storage Invariant: Zero W… Storage Keys",
      body: "Soroban explicitly forbids persisting MuxedAddress (W…) values in ledger storage. MuxFlowTreasury extracts the u64 invoice_id via to.id().unwrap_or(0) and keys every persistent storage entry strictly by u64 (DataKey::Invoice(u64)), guaranteeing zero storage serialization faults.",
    },
    params: [
      {
        name: "Path A (Direct W…)",
        type: "SAC transfer → W…",
        description:
          "Wallet sends directly to 69-char W… address. SAC emits transfer event with to_muxed_id; relayer sweeps into yield via reconcile_and_sweep.",
      },
      {
        name: "Path B (Atomic)",
        type: "pay_invoice(MuxedAddress)",
        description:
          "Freighter or dApp calls pay_invoice(from, to: MuxedAddress, asset, amount) — reconciles and supplies Blend v2.1 yield in a single atomic transaction.",
      },
    ],
    responseFields: [
      {
        name: "MuxFlowTreasury",
        type: "C… (56 chars)",
        description: `${TREASURY_ID} — Single audited Soroban contract on Stellar Testnet.`,
      },
      {
        name: "Blend Testnet V2",
        type: "[LIVE BLEND V2]",
        description: `${BLEND_POOL_ID} — Live institutional yield for XLM and Blend USDC.`,
      },
      {
        name: "MockYieldVault",
        type: "[MOCK VAULT — TESTNET FALLBACK]",
        description: `${TESTNET_CONFIG.contracts.mockYieldVaultId} — Transparent 4.8% APY fallback for Circle USDC, EURC, and Mock USDT0.`,
      },
    ],
    liveGetUrl: "/api/treasury",
    liveGetLabel: "Run Live Request",
    defaultLang: "typescript",
    snippets: {
      curl: `# 1. Inspect live single-contract treasury state & Blend v2.1 positions
curl -s https://your-muxflow-host/api/treasury | jq '{
  contract: .contracts.muxflowTreasuryId,
  protocol: .network.protocolVersion,
  invoices: .summary.invoiceCount,
  xlmInBlend: .totals.totalXlmActiveInBlendRaw
}'`,
      typescript: `import { encodeInvoiceAddress, decodeInvoiceAddress } from "@muxflow/w-compat";

const TREASURY = "${TREASURY_ID}";

// Mint deterministic 69-char CAP-84 W... address (0 stroops rent)
const wAddress = encodeInvoiceAddress(TREASURY, 1042n);
// => "${SAMPLE_W_1042}"

const decoded = decodeInvoiceAddress(wAddress);
console.log(decoded.contractId, decoded.invoiceId); // C..., 1042n`,
      rust: `// MuxFlowTreasury CAP-84 invariant: NEVER store MuxedAddress (W...) in storage!
pub fn pay_invoice(
    env: Env,
    from: Address,
    to: MuxedAddress,
    asset: Address,
    amount: i128,
) -> u64 {
    let invoice_id: u64 = to.id().expect("missing CAP-84 muxed invoice_id");
    // Store strictly under DataKey::Invoice(invoice_id) — zero W... keys
    env.storage().persistent().set(&DataKey::Invoice(invoice_id), &record);
    invoice_id
}`,
      esp32: `// ESP32 POS Terminal: display deterministic W... QR and poll compact JSON
const char* STATUS_URL = "https://your-muxflow-host/api/pos/status/1001";
// Compact response (~120 bytes):
// {"id":1001,"st":"PAID_YIELD","apy":5.2,"w":"${SAMPLE_W_1001.slice(0, 14)}..."}`,
    },
  },
  {
    id: "cli-demo",
    group: "Getting Started",
    persona: "All Developers",
    navLabel: "1-Command CLI Demo",
    title: "1-Command Live Testnet CLI Demo",
    kind: "GUIDE",
    endpoint: "npx muxflow-demo",
    summary:
      "Execute the entire CAP-84 lifecycle from your terminal with zero configuration: generates a fresh deterministic W… invoice, probes Protocol 30 RPC compatibility, funds an ephemeral Testnet buyer via Friendbot, executes atomic Blend v2.1 settlement, and verifies the signed HMAC-SHA256 ERP webhook.",
    params: [
      {
        name: "--invoice-id",
        type: "u64",
        required: false,
        description: "Optional custom unsigned 64-bit invoice ID (defaults to timestamp-derived ID).",
      },
      {
        name: "--amount",
        type: "decimal",
        required: false,
        description: "XLM settlement amount for the Testnet demo transaction (default: 5 XLM).",
      },
    ],
    responseFields: [
      {
        name: "txHash",
        type: "string",
        description: "Confirmed Stellar Testnet transaction hash with Stellar Expert URL.",
      },
      {
        name: "hmacVerified",
        type: "boolean",
        description: "Result of timingSafeEqual HMAC-SHA256 webhook verification.",
      },
    ],
    defaultLang: "curl",
    snippets: {
      curl: `# Run the zero-config live Stellar Testnet CAP-84 end-to-end demo
npx muxflow-demo

# Or run from the monorepo workspace:
pnpm --filter muxflow-demo start`,
      typescript: `import { probeRpcWCompat, encodeInvoiceAddress } from "@muxflow/w-compat";

const wAddr = encodeInvoiceAddress("${TREASURY_ID}", 1042n);
const probe = await probeRpcWCompat("https://soroban-testnet.stellar.org", wAddr);
console.log("Protocol 30 W... ready:", probe.supportsWStrkey && probe.supportsWSimulation);`,
      rust: `# Invoke pay_invoice directly via Stellar CLI (Protocol 30)
stellar contract invoke \\
  --id ${TREASURY_ID} \\
  --network testnet \\
  -- pay_invoice \\
  --from demo_buyer \\
  --to ${SAMPLE_W_1042} \\
  --asset ${XLM_SAC} \\
  --amount 50000000`,
      esp32: `// Flash ESP32-S3 or run the built-in browser simulator at /pos
// Serial monitor prints:
// [MuxFlow] Polling /api/pos/status/1042 -> st=PAID_YIELD apy=5.2%`,
    },
  },

  // ── 2. REST API Reference ───────────────────────────────────────────────
  {
    id: "api-treasury",
    group: "REST API Reference",
    persona: "Fintech / Exchange",
    navLabel: "GET /api/treasury",
    title: "Get Live Treasury & Yield Snapshot",
    kind: "GET",
    endpoint: "/api/treasury",
    summary:
      "Reads real-time Soroban Testnet state across MuxFlowTreasury, Blend Testnet V2 Pool (bToken collateral + supply reserves), and MockYieldVault. Returns all 5 configured asset routes with explicit yield transparency badges.",
    params: [],
    responseFields: [
      {
        name: "network.latestLedger",
        type: "number",
        description: "Latest Stellar Testnet ledger sequence and Protocol 30 version.",
      },
      {
        name: "summary.invoiceCount",
        type: "number",
        description: "Total settled CAP-84 invoices recorded in MuxFlowTreasury.",
      },
      {
        name: "blendPositions",
        type: "Array<BlendPosition>",
        description: "Live bToken collateral & supply positions on Blend Testnet V2.",
      },
      {
        name: "assets",
        type: "Array<OnChainAssetStats>",
        description: "Per-asset balances, yield adapter ([LIVE BLEND V2] vs [MOCK VAULT]), and APY.",
      },
    ],
    liveGetUrl: "/api/treasury",
    liveGetLabel: "Run Live Request",
    defaultLang: "curl",
    snippets: {
      curl: `curl -sS https://your-muxflow-host/api/treasury \\
  -H "Accept: application/json" | jq .`,
      typescript: `const res = await fetch("/api/treasury", { cache: "no-store" });
const snapshot = await res.json();

console.log("Latest Ledger:", snapshot.network.latestLedger);
console.log("Active Blend XLM bTokens:", snapshot.totals.totalXlmActiveInBlendRaw);`,
      rust: `// Equivalent read-only Soroban simulations executed by /api/treasury:
// 1. MuxFlowTreasury::get_treasury_summary()
// 2. MuxFlowTreasury::get_asset_stats(sac_contract_id)
// 3. BlendPoolV2::get_positions(treasury_contract_id)
// 4. MockYieldVault::get_position(treasury_contract_id, sac_contract_id)`,
      esp32: `// Lightweight ESP32 firmware typically polls /api/pos/status/:id (~120 bytes)
// rather than the full /api/treasury telemetry payload.`,
    },
  },
  {
    id: "api-invoices-list",
    group: "REST API Reference",
    persona: "Fintech / Exchange",
    navLabel: "GET /api/invoices",
    title: "List & Sync CAP-84 Invoices",
    kind: "GET",
    endpoint: "/api/invoices",
    summary:
      "Lists all tracked CAP-84 invoices sorted newest-first and reconciles pending invoices live against MuxFlowTreasury::get_invoice(u64) on Stellar Testnet. Automatically emits signed HMAC-SHA256 webhooks when newly settled invoices are detected.",
    params: [],
    responseFields: [
      {
        name: "treasuryContractId",
        type: "string",
        description: "Single MuxFlowTreasury C… contract ID backing every W… invoice.",
      },
      {
        name: "nextInvoiceId",
        type: "string (u64)",
        description: "Next suggested monotonically increasing 64-bit invoice ID.",
      },
      {
        name: "invoices",
        type: "Array<StoredInvoice>",
        description: "Invoice records including wAddress, status, settlementPath, and yieldBadge.",
      },
    ],
    liveGetUrl: "/api/invoices",
    liveGetLabel: "Run Live Request",
    defaultLang: "curl",
    snippets: {
      curl: `curl -sS https://your-muxflow-host/api/invoices | jq '.invoices[] | {invoiceId, status, wAddress, yieldBadge}'`,
      typescript: `const res = await fetch("/api/invoices", { cache: "no-store" });
const { invoices, nextInvoiceId } = await res.json();
console.log(\`\${invoices.length} invoices loaded. Next ID: \${nextInvoiceId}\`);`,
      rust: `// On-chain lookup for each invoiceId (u64 key, never W...):
let inv: Option<InvoiceRecord> = treasury_client.get_invoice(&1001u64);`,
      esp32: `// Fetch active invoice list on POS boot to populate counter presets
http.begin(client, "https://your-muxflow-host/api/invoices");`,
    },
  },
  {
    id: "api-invoices-create",
    group: "REST API Reference",
    persona: "Fintech / Exchange",
    navLabel: "POST /api/invoices",
    title: "Create Deterministic CAP-84 Invoice",
    kind: "POST",
    endpoint: "/api/invoices",
    summary:
      "Validates u64 bounds via Zod, mints a deterministic 69-char W… address using @muxflow/w-compat (0 stroops deployment rent), generates a ready-to-display QR code PNG data URL, and registers the pending invoice.",
    callout: {
      tone: "security",
      title: "Strict uint64 & Decimal Validation",
      body: "invoiceId is validated against [0 .. 18446744073709551615] and amount is strictly parsed into 7-decimal stroops using BigInt arithmetic (zero IEEE-754 floating-point drift).",
    },
    params: [
      {
        name: "invoiceId",
        type: "string | number (u64)",
        required: false,
        description: "Unsigned 64-bit invoice ID. Auto-incremented if omitted.",
      },
      {
        name: "assetKey",
        type: '"XLM" | "USDC_BLEND" | "USDC_CIRCLE" | "EURC" | "USDT0"',
        required: false,
        description: 'Target Stellar Testnet SAC asset (default: "XLM").',
      },
      {
        name: "amount",
        type: "string",
        required: true,
        description: 'Positive decimal string with up to 7 fractional digits (e.g. "25.00").',
      },
      {
        name: "buyerName",
        type: "string",
        required: false,
        description: "Counterparty display name for ERP invoice reconciliation.",
      },
    ],
    responseFields: [
      {
        name: "wAddress",
        type: "string (69 chars)",
        description: "Deterministic SEP-23 0xb0 muxed contract address.",
      },
      {
        name: "qrDataUrl",
        type: "string (data:image/png)",
        description: "High-contrast QR code encoding wAddress for counter POS or standee.",
      },
      {
        name: "yieldBadge",
        type: "string",
        description: "LIVE BLEND V2 or MOCK VAULT — TESTNET FALLBACK.",
      },
    ],
    defaultLang: "curl",
    snippets: {
      curl: `curl -X POST https://your-muxflow-host/api/invoices \\
  -H "Content-Type: application/json" \\
  -d '{
    "invoiceId": "1042",
    "assetKey": "XLM",
    "amount": "25.00",
    "buyerName": "Rotterdam Roasters B.V.",
    "reference": "PO-RTM-1042 · Washed Arabica"
  }'`,
      typescript: `const res = await fetch("/api/invoices", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    invoiceId: "1042",
    assetKey: "XLM",
    amount: "25.00",
    buyerName: "Rotterdam Roasters B.V.",
  }),
});
const { wAddress, qrDataUrl, yieldBadge } = await res.json();`,
      rust: `// Zero on-chain transaction is required to create an invoice!
// W... addresses are pure deterministic SEP-23 encodings of (C..., u64).
// Settlement lazily writes DataKey::Invoice(1042u64) upon payment.`,
      esp32: `// Counter POS can pre-compute W... locally or request via POST /api/invoices
// then display the 69-char W... string as a Version-4 QR matrix on OLED/E-Ink.`,
    },
  },
  {
    id: "api-pos-status",
    group: "REST API Reference",
    persona: "Hardware POS / ESP32",
    navLabel: "GET /api/pos/status/:id",
    title: "Poll POS Invoice Settlement Status",
    kind: "GET",
    endpoint: "/api/pos/status/:id",
    summary:
      "Ultra-fast status endpoint tailored for tablet POS terminals and constrained ESP32/Arduino microcontrollers. Queries live on-chain MuxFlowTreasury state and returns compact status flags (st: PENDING | PAID | PAID_YIELD) alongside yield APY and webhook verification status.",
    params: [
      {
        name: "id",
        type: "u64 (path param)",
        required: true,
        description: "Unsigned 64-bit invoice ID (e.g. 1001).",
      },
    ],
    responseFields: [
      {
        name: "st",
        type: '"PENDING" | "PAID" | "PAID_YIELD"',
        description: "Compact microcontroller-friendly status token.",
      },
      {
        name: "w / wAddress",
        type: "string (69 chars)",
        description: "Deterministic CAP-84 W… address for the requested invoice ID.",
      },
      {
        name: "apy",
        type: "number",
        description: "Active yield APY percentage (e.g. 5.2 for Blend V2 XLM).",
      },
      {
        name: "webhookVerified",
        type: "boolean",
        description: "Confirms signed ERP webhook was generated and HMAC-verified.",
      },
    ],
    liveGetUrl: "/api/pos/status/1001",
    liveGetLabel: "Run Live Request",
    defaultLang: "curl",
    snippets: {
      curl: `curl -sS https://your-muxflow-host/api/pos/status/1001 | jq '{id, st, status, yieldBadge, apy, webhookVerified}'`,
      typescript: `const res = await fetch("/api/pos/status/1001", { cache: "no-store" });
const status = await res.json();
if (status.st === "PAID_YIELD") {
  console.log(\`Reconciled + Earning \${status.apy}% Blend Yield!\`);
}`,
      rust: `// On-chain backing call:
// MuxFlowTreasury::get_invoice(env, 1001u64) -> InvoiceRecord { status: PaidAndYielding, .. }`,
      esp32: `#include <HTTPClient.h>
#include <ArduinoJson.h>

void pollMuxFlowPos(uint64_t invoiceId) {
  HTTPClient http;
  http.begin("https://your-muxflow-host/api/pos/status/" + String((unsigned long)invoiceId));
  if (http.GET() == 200) {
    StaticJsonDocument<512> doc;
    deserializeJson(doc, http.getString());
    const char* st = doc["st"]; // "PAID_YIELD"
    if (strcmp(st, "PAID_YIELD") == 0) {
      renderGreenReconciledBanner(doc["apy"].as<float>());
    }
  }
  http.end();
}`,
    },
  },
  {
    id: "api-reconciler",
    group: "REST API Reference",
    persona: "Backend / ERP",
    navLabel: "GET /api/reconciler",
    title: "Stream CAP-84 Soroban RPC Events",
    kind: "GET",
    endpoint: "/api/reconciler",
    summary:
      "Queries Soroban Testnet RPC getEvents over a rolling 5,000-ledger window across XLM, Blend USDC, and USDT0 SAC contracts plus MuxFlowTreasury. Decodes CAP-84 to_muxed_id via parseSacTransferEvent() and reconstructs each 69-char W… address.",
    params: [],
    responseFields: [
      {
        name: "latestLedger / startLedger",
        type: "number",
        description: "Scanned Stellar Testnet ledger range.",
      },
      {
        name: "liveEventsCount",
        type: "number",
        description: "Count of live RPC events matched in the active ledger window.",
      },
      {
        name: "events",
        type: "Array<ReconcilerEventItem>",
        description: "Normalized sac_transfer_muxed, muxflow_reconcile, and yield events.",
      },
    ],
    liveGetUrl: "/api/reconciler",
    liveGetLabel: "Run Live Request",
    defaultLang: "curl",
    snippets: {
      curl: `curl -sS https://your-muxflow-host/api/reconciler | jq '{latestLedger, liveEventsCount, sample: .events[0]}'`,
      typescript: `const res = await fetch("/api/reconciler", { cache: "no-store" });
const { events, latestLedger } = await res.json();
for (const ev of events) {
  console.log(ev.eventType, "to_muxed_id=", ev.invoiceId, ev.wAddress);
}`,
      rust: `// SAC emits CAP-84 transfer event with topic = [Symbol("transfer"), from, to_base_C...]
// and value = Map { "amount": i128, "to_muxed_id": u64 }
// MuxFlowTreasury emits topic = [Symbol("muxflow"), Symbol("reconcile"), invoice_id: u64]`,
      esp32: `// Offload RPC getEvents indexing to your backend or MuxFlow's /api/reconciler.
// ESP32 only needs lightweight /api/pos/status/:id polling.`,
    },
  },
  {
    id: "api-webhooks",
    group: "REST API Reference",
    persona: "Backend / ERP",
    navLabel: "POST /api/webhooks",
    title: "Sign & Verify HMAC-SHA256 ERP Webhooks",
    kind: "POST",
    endpoint: "/api/webhooks",
    summary:
      "Supports GET to inspect recent signed webhook deliveries (with pre-transformed Jurnal Mekari, Xero, and QuickBooks schemas) and POST with action: 'sign' or action: 'verify' using constant-time HMAC-SHA256 verification.",
    callout: {
      tone: "security",
      title: "Replay Protection & Constant-Time Verification",
      body: "Signatures follow Stripe's scheme: X-MuxFlow-Signature: t=<unix>,v1=<hmac_sha256_hex> computed over `${t}.${rawBody}`. Always verify against the exact raw HTTP body bytes before JSON parsing.",
    },
    params: [
      {
        name: "action",
        type: '"sign" | "verify"',
        required: true,
        description: "Discriminated action mode.",
      },
      {
        name: "invoiceId",
        type: "string (u64)",
        required: false,
        description: 'Required when action="sign". Generates & signs a fresh delivery.',
      },
      {
        name: "rawBody",
        type: "string",
        required: false,
        description: 'Required when action="verify". Exact raw JSON body bytes.',
      },
      {
        name: "signatureHeader",
        type: "string",
        required: false,
        description: 'Required when action="verify". Full X-MuxFlow-Signature header value.',
      },
    ],
    responseFields: [
      {
        name: "valid",
        type: "boolean",
        description: "True only when HMAC digest matches via timingSafeEqual within tolerance.",
      },
      {
        name: "delivery.formats",
        type: "ErpFormatBundle",
        description: "Ready-to-post Canonical, Jurnal Mekari ID, Xero, and QuickBooks objects.",
      },
    ],
    liveGetUrl: "/api/webhooks",
    liveGetLabel: "Run Live Request",
    defaultLang: "curl",
    snippets: {
      curl: `# Verify an incoming X-MuxFlow-Signature header
curl -X POST https://your-muxflow-host/api/webhooks \\
  -H "Content-Type: application/json" \\
  -d '{
    "action": "verify",
    "rawBody": "{\\"event\\":\\"invoice.yield_supplied\\"}",
    "signatureHeader": "t=1765730472,v1=<hex_digest>"
  }'`,
      typescript: `// Sign a test delivery for Invoice #1001
const res = await fetch("/api/webhooks", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ action: "sign", invoiceId: "1001" }),
});
const { delivery } = await res.json();
console.log("X-MuxFlow-Signature:", delivery.signatureHeader);`,
      rust: `// Webhooks are emitted off-chain by the CAP-84 reconciler after verifying
// finalized Stellar ledger events (zero trust required on client payloads).`,
      esp32: `// ERP webhooks target your accounting backend (Jurnal Mekari / Xero / QuickBooks).
// POS hardware reads webhookVerified=true via GET /api/pos/status/:id.`,
    },
  },
  {
    id: "api-compat-probe",
    group: "REST API Reference",
    persona: "Wallet / dApp",
    navLabel: "GET /api/compat/probe",
    title: "Probe Protocol 30 W… RPC Compatibility",
    kind: "GET",
    endpoint: "/api/compat/probe",
    summary:
      "Runs a live SDK + Soroban RPC compatibility probe verifying whether the target Stellar RPC node parses 69-char CAP-84 W… StrKeys and simulates ScAddress::MuxedContract XDR payloads.",
    callout: {
      tone: "security",
      title: "SSRF Hardening Allowlist",
      body: "The optional rpcUrl parameter is strictly restricted to HTTPS port 443 endpoints on the vetted public Stellar Soroban RPC allowlist (soroban-testnet.stellar.org, mainnet.sorobanrpc.com, rpc-futurenet.stellar.org, etc.).",
    },
    params: [
      {
        name: "wAddress",
        type: "string (69-char W…)",
        required: false,
        description: "Valid CAP-84 W… address to test in XDR simulation (defaults to Invoice #1001).",
      },
      {
        name: "rpcUrl",
        type: "https:// URL (allowlisted)",
        required: false,
        description: "Optional allowlisted Stellar Soroban RPC endpoint.",
      },
    ],
    responseFields: [
      {
        name: "rpc.supportsWStrkey",
        type: "boolean",
        description: "True when the RPC accepts CAP-84 W… StrKey encodings.",
      },
      {
        name: "rpc.supportsWSimulation",
        type: "boolean",
        description: "True when simulateTransaction succeeds with MuxedAddress arguments.",
      },
      {
        name: "rpc.latencyMs",
        type: "number",
        description: "Measured round-trip probe latency in milliseconds.",
      },
    ],
    liveGetUrl: "/api/compat/probe",
    liveGetLabel: "Run Live Request",
    defaultLang: "curl",
    snippets: {
      curl: `curl -sS "https://your-muxflow-host/api/compat/probe?wAddress=${SAMPLE_W_1001}" | jq '{rpcUrl, rpc, sdk}'`,
      typescript: `const res = await fetch("/api/compat/probe", { cache: "no-store" });
const probe = await res.json();
console.log("RPC latency:", probe.rpc.latencyMs, "ms | Mode:", probe.rpc.recommendedMode);`,
      rust: `// Equivalent Soroban RPC JSON-RPC check:
// simulateTransaction on MuxFlowTreasury::get_treasury_summary / pay_invoice
// with ScVal::Address(ScAddress::MuxedContract(W...))`,
      esp32: `// Wallet & RPC probing runs in web/backend SDKs before choosing Path A vs Path B.`,
    },
  },
  {
    id: "api-demo-pay",
    group: "REST API Reference",
    persona: "Fintech / Exchange",
    navLabel: "POST /api/demo-pay",
    title: "Execute 1-Click Live Testnet Settlement",
    kind: "POST",
    endpoint: "/api/demo-pay",
    summary:
      "Funds an ephemeral Stellar Testnet buyer keypair via Friendbot, builds and signs a real MuxFlowTreasury::pay_invoice(buyer, W…, XLM_SAC, amount) transaction, waits for Testnet ledger finality (~5s), supplies Blend V2 yield, and emits a signed ERP webhook.",
    callout: {
      tone: "info",
      title: "Testnet Sandbox Only (Capped at 500 XLM)",
      body: "Intended for live POS demonstrations and integration testing on Stellar Testnet. Rejects already-settled invoice IDs with HTTP 409 Conflict to guarantee idempotency.",
    },
    params: [
      {
        name: "invoiceId",
        type: "string | number (u64)",
        required: false,
        description: "Pending invoice ID to settle (auto-generates next ID if omitted).",
      },
      {
        name: "amountXlm",
        type: "string | number",
        required: false,
        description: 'Settlement amount (> 0 and <= 500 XLM; default: "5").',
      },
    ],
    responseFields: [
      {
        name: "txHash",
        type: "string",
        description: "Confirmed Stellar Testnet transaction hash.",
      },
      {
        name: "ledger",
        type: "number",
        description: "Finalized Stellar Testnet ledger sequence.",
      },
      {
        name: "yieldBadge",
        type: '"LIVE BLEND V2"',
        description: "Confirms XLM was atomically supplied to Blend Testnet V2 Pool.",
      },
    ],
    defaultLang: "curl",
    snippets: {
      curl: `curl -X POST https://your-muxflow-host/api/demo-pay \\
  -H "Content-Type: application/json" \\
  -d '{
    "invoiceId": "1042",
    "amountXlm": "5"
  }'`,
      typescript: `const res = await fetch("/api/demo-pay", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ invoiceId: "1042", amountXlm: "5" }),
});
const { txHash, explorerUrl, ledger } = await res.json();
console.log(\`Settled at ledger #\${ledger}: \${explorerUrl}\`);`,
      rust: `// Underlying Soroban call executed by /api/demo-pay:
// treasury.call("pay_invoice", buyer_addr, Address::from_string(w_addr), xlm_sac, 50_000_000i128)`,
      esp32: `// Triggered from the Counter Tablet POS or Browser Demo button;
// ESP32 observes st="PAID_YIELD" on the very next poll (~5s).`,
    },
  },

  // ── 3. @muxflow/w-compat SDK ────────────────────────────────────────────
  {
    id: "sdk-strkey",
    group: "@muxflow/w-compat SDK",
    persona: "Wallet / dApp",
    navLabel: "encode / decodeInvoiceAddress",
    title: "encodeInvoiceAddress & decodeInvoiceAddress",
    kind: "SDK",
    endpoint: "@muxflow/w-compat/strkey",
    summary:
      "Browser-safe & Node.js-safe CAP-84 StrKey primitives implementing SEP-23 version byte 0xb0 (22 << 3) with full RFC 4648 unpadded Base32 and little-endian CRC16-XModem verification up to u64::MAX (18,446,744,073,709,551,615).",
    params: [
      {
        name: "contractId",
        type: "string (56-char C…)",
        required: true,
        description: "Base Soroban contract ID (SEP-23 version byte 0x10).",
      },
      {
        name: "invoiceId",
        type: "bigint | number | string",
        required: true,
        description: "Unsigned 64-bit integer within [0 .. 2⁶⁴ - 1].",
      },
    ],
    responseFields: [
      {
        name: "wAddress",
        type: "string (69 chars)",
        description: "Binary layout: [0xb0][32B contract hash][8B big-endian u64][2B CRC16].",
      },
      {
        name: "rawContractBytes",
        type: "Uint8Array (32 bytes)",
        description: "Decoded 32-byte base contract payload returned by decodeInvoiceAddress().",
      },
    ],
    defaultLang: "typescript",
    snippets: {
      curl: `# Subpath import safe for browsers (zero node:crypto dependency):
# import { encodeInvoiceAddress, decodeInvoiceAddress, validateStellarAddress } from "@muxflow/w-compat/strkey";`,
      typescript: `import {
  encodeInvoiceAddress,
  decodeInvoiceAddress,
  validateStellarAddress,
  U64_MAX,
} from "@muxflow/w-compat/strkey";

const w = encodeInvoiceAddress("${TREASURY_ID}", U64_MAX);
const report = validateStellarAddress(w);
// => { valid: true, kind: "muxed_contract", versionByte: 0xb0, checksumValid: true }

const { contractId, invoiceId } = decodeInvoiceAddress(w);
console.assert(invoiceId === U64_MAX);`,
      rust: `// Rust / Soroban SDK equivalent on-chain:
use soroban_sdk::{Address, MuxedAddress};

let base_contract: Address = to.address();
let invoice_id: Option<u64> = to.id();`,
      esp32: `// Deterministic encoding means a merchant's backend can print static W... QRs
// on table standees or send the 69-byte ASCII string over BLE/Wi-Fi to ESP32.`,
    },
  },
  {
    id: "sdk-events",
    group: "@muxflow/w-compat SDK",
    persona: "Backend / ERP",
    navLabel: "parseSacTransferEvent",
    title: "parseSacTransferEvent",
    kind: "SDK",
    endpoint: "@muxflow/w-compat/events",
    summary:
      "Parses raw Soroban RPC getEvents items from any Stellar Asset Contract (SAC). Automatically detects CAP-84 muxed transfer maps ({ amount, to_muxed_id }), extracts the u64 invoice ID, and derives the full 69-char W… address.",
    params: [
      {
        name: "event",
        type: "rpc.Api.EventResponse",
        required: true,
        description: "Raw contract event returned by Soroban RPC server.getEvents().",
      },
    ],
    responseFields: [
      {
        name: "toMuxedId",
        type: "bigint | null",
        description: "Extracted CAP-84 u64 invoice ID (null for non-muxed transfers).",
      },
      {
        name: "derivedWAddress",
        type: "string | null",
        description: "Reconstructed 69-char W… address when toBaseAddress is a C… contract.",
      },
      {
        name: "amount",
        type: "bigint",
        description: "Exact i128 stroops amount transferred.",
      },
    ],
    liveGetUrl: "/api/reconciler",
    liveGetLabel: "Run Live Request",
    defaultLang: "typescript",
    snippets: {
      curl: `# Inspect live output of parseSacTransferEvent() via /api/reconciler:
curl -sS https://your-muxflow-host/api/reconciler | jq '.events[] | select(.eventType=="sac_transfer_muxed")'`,
      typescript: `import { rpc } from "@stellar/stellar-sdk";
import { parseSacTransferEvent } from "@muxflow/w-compat/events";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const res = await server.getEvents({ startLedger, filters: [/* SAC transfer */] });

for (const raw of res.events) {
  const parsed = parseSacTransferEvent(raw);
  if (parsed?.isMuxed && parsed.toBaseAddress === "${TREASURY_ID}") {
    console.log("Paid invoice #", parsed.toMuxedId, "W=", parsed.derivedWAddress);
  }
}`,
      rust: `// SAC CAP-84 event emission format (Protocol 30):
// topics: (symbol_short!("transfer"), from: Address, to_base: Address, asset: String)
// data:   Map { symbol_short!("amount") => i128, symbol_short!("to_muxed_id") => u64 }`,
      esp32: `// Event parsing runs on your backend indexer; ESP32 receives the distilled status.`,
    },
  },
  {
    id: "sdk-webhooks",
    group: "@muxflow/w-compat SDK",
    persona: "Backend / ERP",
    navLabel: "verifyWebhookSignature",
    title: "verifyWebhookSignature",
    kind: "SDK",
    endpoint: "@muxflow/w-compat/webhook",
    summary:
      "Node.js server utility verifying X-MuxFlow-Signature headers using crypto.timingSafeEqual against HMAC-SHA256(secret, `${timestamp}.${rawBody}`) with configurable replay tolerance.",
    params: [
      {
        name: "rawBody",
        type: "string",
        required: true,
        description: "Unmodified raw HTTP request body string.",
      },
      {
        name: "signatureHeader",
        type: "string",
        required: true,
        description: 'Header value formatted as "t=<unix>,v1=<64-hex-chars>".',
      },
      {
        name: "secret",
        type: "string",
        required: true,
        description: "Merchant webhook signing secret (whsec_...).",
      },
      {
        name: "toleranceSec",
        type: "number",
        required: false,
        description: "Maximum allowed timestamp drift in seconds (default: 300).",
      },
    ],
    responseFields: [
      {
        name: "returns",
        type: "boolean",
        description: "True iff timestamp is within tolerance and HMAC digest matches exactly.",
      },
    ],
    defaultLang: "typescript",
    snippets: {
      curl: `# Header format sent on every MuxFlow ERP webhook:
# X-MuxFlow-Signature: t=1765730472,v1=7f4c...e901
# Idempotency-Key: muxflow:testnet:inv:1001:yield_supplied`,
      typescript: `import { verifyWebhookSignature, ErpWebhookPayloadSchema } from "@muxflow/w-compat/webhook";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-muxflow-signature") ?? "";

  if (!verifyWebhookSignature(rawBody, sig, process.env.MUXFLOW_WEBHOOK_SECRET!)) {
    return new Response("Invalid HMAC signature", { status: 401 });
  }

  const event = ErpWebhookPayloadSchema.parse(JSON.parse(rawBody));
  // Post double-entry journal to Jurnal Mekari / Xero / QuickBooks
  return Response.json({ received: true, idempotencyKey: event.idempotencyKey });
}`,
      rust: `// Rust backend webhook verifier:
// Compute HMAC-SHA256(secret, format!("{timestamp}.{raw_body}"))
// and compare with constant-time subtle::ConstantTimeEq.`,
      esp32: `// Webhook signature verification belongs on your ERP/backend server.`,
    },
  },

  // ── 4. Soroban Contract ABI ─────────────────────────────────────────────
  {
    id: "abi-pay-invoice",
    group: "Soroban Contract ABI",
    persona: "Fintech / Exchange",
    navLabel: "pay_invoice (MuxedAddress)",
    title: "MuxFlowTreasury::pay_invoice",
    kind: "ABI",
    endpoint: "pay_invoice(from: Address, to: MuxedAddress, asset: Address, amount: i128) -> u64",
    summary:
      "Path B atomic settlement entrypoint. Verifies buyer auth, extracts the u64 invoice_id from the CAP-84 MuxedAddress parameter, pulls SAC tokens into MuxFlowTreasury, records settlement under DataKey::Invoice(u64), and auto-supplies into the configured Blend v2.1 Pool or MockYieldVault.",
    callout: {
      tone: "cap84",
      title: "Zero W… Storage Keys Guarantee",
      body: "pay_invoice validates to.address() == env.current_contract_address(), extracts invoice_id: u64 = to.id().expect(...), and discards the MuxedAddress before touching ledger storage. Every persistent record is strictly keyed by u64.",
    },
    params: [
      { name: "from", type: "Address", required: true, description: "Payer account (requires auth)." },
      {
        name: "to",
        type: "MuxedAddress (W…)",
        required: true,
        description: "CAP-84 muxed contract address encoding (MuxFlowTreasury, invoice_id).",
      },
      { name: "asset", type: "Address (C…)", required: true, description: "SAC token contract ID." },
      { name: "amount", type: "i128", required: true, description: "Positive amount in stroops." },
    ],
    responseFields: [
      {
        name: "returns",
        type: "u64",
        description: "Settled invoice_id emitted in muxflow::reconcile event.",
      },
    ],
    defaultLang: "rust",
    snippets: {
      curl: `stellar contract invoke \\
  --id ${TREASURY_ID} \\
  --network testnet \\
  --source demo_buyer \\
  -- pay_invoice \\
  --from demo_buyer \\
  --to ${SAMPLE_W_1042} \\
  --asset ${XLM_SAC} \\
  --amount 250000000`,
      typescript: `import { Address, Contract, nativeToScVal } from "@stellar/stellar-sdk";

const treasury = new Contract("${TREASURY_ID}");
const op = treasury.call(
  "pay_invoice",
  new Address(buyerPublicKey).toScVal(),
  Address.fromString("${SAMPLE_W_1042}").toScVal(), // CAP-84 MuxedAddress!
  new Address("${XLM_SAC}").toScVal(),
  nativeToScVal(250_000_000n, { type: "i128" }),
);`,
      rust: `pub fn pay_invoice(
    env: Env,
    from: Address,
    to: MuxedAddress,
    asset: Address,
    amount: i128,
) -> u64 {
    from.require_auth();
    assert_eq!(to.address(), env.current_contract_address(), "wrong treasury");
    let invoice_id = to.id().expect("CAP-84 W... must include u64 invoice_id");
    // Pull SAC tokens -> record DataKey::Invoice(invoice_id) -> auto-supply Blend v2.1
    invoice_id
}`,
      esp32: `// Wallets / Freighter execute pay_invoice; ESP32 watches settlement via /api/pos/status/:id.`,
    },
  },
  {
    id: "abi-reconcile-sweep",
    group: "Soroban Contract ABI",
    persona: "Backend / ERP",
    navLabel: "reconcile_and_sweep",
    title: "MuxFlowTreasury::reconcile_and_sweep",
    kind: "ABI",
    endpoint:
      "reconcile_and_sweep(invoice_id: u64, asset: Address, amount: i128, payer: Address) -> bool",
    summary:
      "Path A relayer entrypoint. After a CAP-84 native wallet transfers SAC tokens directly to a W… address, the reconciler reads to_muxed_id from the SAC transfer event and calls reconcile_and_sweep to verify unallocated surplus balance, mark DataKey::Invoice(invoice_id) paid, and sweep funds into Blend v2.1 / MockYieldVault.",
    params: [
      {
        name: "invoice_id",
        type: "u64",
        required: true,
        description: "Decoded to_muxed_id from the CAP-84 SAC transfer event.",
      },
      { name: "asset", type: "Address (C…)", required: true, description: "SAC token contract ID." },
      {
        name: "amount",
        type: "i128",
        required: true,
        description: "Exact transferred amount verified against contract unallocated surplus.",
      },
      { name: "payer", type: "Address", required: true, description: "Sender extracted from SAC event." },
    ],
    responseFields: [
      {
        name: "returns",
        type: "bool",
        description: "True when swept into yield adapter; prevents double-accounting via surplus check.",
      },
    ],
    defaultLang: "rust",
    snippets: {
      curl: `stellar contract invoke \\
  --id ${TREASURY_ID} \\
  --network testnet \\
  --source relayer \\
  -- reconcile_and_sweep \\
  --invoice_id 1002 \\
  --asset ${XLM_SAC} \\
  --amount 150000000 \\
  --payer ${TESTNET_CONFIG.accounts.demoBuyerPublicKey}`,
      typescript: `// Relayer triggers Path A sweep after parseSacTransferEvent() returns toMuxedId
const op = treasury.call(
  "reconcile_and_sweep",
  nativeToScVal(parsed.toMuxedId, { type: "u64" }),
  new Address(parsed.assetContractId).toScVal(),
  nativeToScVal(parsed.amount, { type: "i128" }),
  new Address(parsed.from).toScVal(),
);`,
      rust: `pub fn reconcile_and_sweep(
    env: Env,
    invoice_id: u64,
    asset: Address,
    amount: i128,
    payer: Address,
) -> bool {
    relayer.require_auth();
    // Verifies live_balance - accounted_idle >= amount before attributing invoice_id
    // Stores DataKey::Invoice(invoice_id) (u64 key, zero W... keys) & sweeps to Blend V2
    true
}`,
      esp32: `// Relayer executes reconcile_and_sweep automatically within 1 ledger of direct W... payment.`,
    },
  },
  {
    id: "abi-withdraw-yield",
    group: "Soroban Contract ABI",
    persona: "Fintech / Exchange",
    navLabel: "withdraw_yield",
    title: "MuxFlowTreasury::withdraw_yield",
    kind: "ABI",
    endpoint: "withdraw_yield(asset: Address, amount: i128, recipient: Address) -> i128",
    summary:
      "Admin-authorized withdrawal from active Blend v2.1 Pool collateral or MockYieldVault back to the merchant's operating wallet. Updates on-chain total_withdrawn telemetry and emits muxflow::yield_out.",
    params: [
      { name: "asset", type: "Address (C…)", required: true, description: "SAC token contract ID." },
      {
        name: "amount",
        type: "i128",
        required: true,
        description: "Withdrawal amount in stroops.",
      },
      {
        name: "recipient",
        type: "Address (G…)",
        required: true,
        description: "Destination merchant operating account.",
      },
    ],
    responseFields: [
      {
        name: "returns",
        type: "i128",
        description: "Net amount withdrawn and transferred to recipient.",
      },
    ],
    defaultLang: "rust",
    snippets: {
      curl: `stellar contract invoke \\
  --id ${TREASURY_ID} \\
  --network testnet \\
  --source admin \\
  -- withdraw_yield \\
  --asset ${XLM_SAC} \\
  --amount 100000000 \\
  --recipient ${TESTNET_CONFIG.accounts.adminPublicKey}`,
      typescript: `// Signed via Freighter v6 from /balances -> Withdraw Yield modal
const op = treasury.call(
  "withdraw_yield",
  new Address("${XLM_SAC}").toScVal(),
  nativeToScVal(100_000_000n, { type: "i128" }),
  new Address(adminPublicKey).toScVal(),
);`,
      rust: `pub fn withdraw_yield(
    env: Env,
    asset: Address,
    amount: i128,
    recipient: Address,
) -> i128 {
    admin.require_auth();
    // Redeems from Blend V2 Pool (request_type=3) or MockYieldVault -> transfers to recipient
    amount
}`,
      esp32: `// Treasury withdrawals require merchant admin Freighter signature (never stored on POS hardware).`,
    },
  },

  // ── 5. Hardware POS / ESP32 ─────────────────────────────────────────────
  {
    id: "esp32-polling",
    group: "Hardware POS / ESP32",
    persona: "Hardware POS / ESP32",
    navLabel: "120-Byte Polling Contract",
    title: "ESP32 OLED / E-Ink 120-Byte Polling Contract",
    kind: "IOT",
    endpoint: "GET /api/pos/status/:id → ~120-Byte Core Fields",
    summary:
      "Designed for low-RAM Wi-Fi microcontrollers (ESP32-C3/S3, RP2040-W) driving counter E-Ink or OLED payment standees. Because W… addresses are deterministic, the microcontroller displays a QR code offline and polls GET /api/pos/status/:id every 2 seconds until st transitions from PENDING to PAID_YIELD.",
    params: [
      {
        name: "Poll Interval",
        type: "2000 ms",
        description: "Matches Stellar's ~5-second ledger close time without draining battery.",
      },
      {
        name: "Core JSON Keys",
        type: "id, st, apy, w",
        description: "Fits inside a 512-byte StaticJsonDocument with zero heap fragmentation.",
      },
    ],
    responseFields: [
      {
        name: "st",
        type: '"PENDING" | "PAID" | "PAID_YIELD"',
        description: "Triggers emerald confirmation screen & buzzer.",
      },
      {
        name: "apy",
        type: "number",
        description: "Displayed on counter receipt (e.g. 'Earning 5.2% Blend Yield').",
      },
    ],
    liveGetUrl: "/api/pos/status/1001",
    liveGetLabel: "Run Live Request",
    defaultLang: "esp32",
    snippets: {
      curl: `# Verify compact POS hardware fields live:
curl -sS https://your-muxflow-host/api/pos/status/1001 | jq '{id, st, apy, w}'`,
      typescript: `// Counter Tablet POS uses the exact same polling loop as ESP32 hardware
const timer = setInterval(async () => {
  const res = await fetch(\`/api/pos/status/\${invoiceId}\`, { cache: "no-store" });
  const data = await res.json();
  if (data.st === "PAID_YIELD") {
    clearInterval(timer);
    showEmeraldReconciledScreen(data);
  }
}, 2000);`,
      rust: `// Embedded Rust (esp-idf-svc) uses the same GET /api/pos/status/:id JSON contract
#[derive(serde::Deserialize)]
struct PosStatus { id: u64, st: heapless::String<16>, apy: f32 }`,
      esp32: `#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ENDPOINT = "https://your-muxflow-host/api/pos/status/1001";

void loop() {
  HTTPClient http;
  http.begin(ENDPOINT);
  if (http.GET() == HTTP_CODE_OK) {
    StaticJsonDocument<512> doc;
    if (!deserializeJson(doc, http.getString())) {
      const char* st = doc["st"] | "PENDING";
      float apy = doc["apy"] | 0.0f;
      if (strcmp(st, "PAID_YIELD") == 0) {
        displayShowPaid("RECONCILED + BLEND YIELD", apy);
        tone(BUZZER_PIN, 2400, 140);
        delay(10000);
      }
    }
  }
  http.end();
  delay(2000);
}`,
    },
  },
];

const LANG_TABS: Array<{ id: CodeLang; label: string }> = [
  { id: "curl", label: "cURL" },
  { id: "typescript", label: "TypeScript" },
  { id: "rust", label: "Soroban Rust" },
  { id: "esp32", label: "ESP32 C++" },
];

function kindBadgeTone(kind: DocKind): BadgeTone {
  switch (kind) {
    case "GET":
      return "emerald";
    case "POST":
      return "accent";
    case "SDK":
      return "solid";
    case "ABI":
      return "expired";
    case "IOT":
      return "live";
    default:
      return "neutral";
  }
}

interface LiveResponseState {
  url: string;
  status: number;
  ok: boolean;
  latencyMs: number;
  body: string;
  ranAt: string;
}

export function ApiDocsView() {
  const [activeId, setActiveId] = useState<string>(DOC_SECTIONS[0]!.id);
  const [codeLang, setCodeLang] = useState<CodeLang>("typescript");
  const [runningLive, setRunningLive] = useState(false);
  const [liveResponses, setLiveResponses] = useState<Record<string, LiveResponseState>>({});

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const groupedNav = useMemo(() => {
    const groups: Array<{ name: string; items: DocSection[] }> = [];
    for (const sec of DOC_SECTIONS) {
      let existing = groups.find((g) => g.name === sec.group);
      if (!existing) {
        existing = { name: sec.group, items: [] };
        groups.push(existing);
      }
      existing.items.push(sec);
    }
    return groups;
  }, []);

  const activeSection = useMemo(
    () => DOC_SECTIONS.find((s) => s.id === activeId) ?? DOC_SECTIONS[0]!,
    [activeId],
  );

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topEntry = visible[0];
        if (topEntry?.target instanceof HTMLElement) {
          const id = topEntry.target.dataset.docId;
          if (id) setActiveId(id);
        }
      },
      { rootMargin: "-110px 0px -58% 0px", threshold: 0.1 },
    );

    for (const sec of DOC_SECTIONS) {
      const el = sectionRefs.current[sec.id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  function selectSection(sec: DocSection, shouldScroll = true) {
    setActiveId(sec.id);
    if (sec.defaultLang) {
      setCodeLang(sec.defaultLang);
    }
    if (shouldScroll) {
      const el = sectionRefs.current[sec.id];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  async function runLiveGet(sec: DocSection) {
    if (!sec.liveGetUrl) return;
    setRunningLive(true);
    const t0 = performance.now();
    try {
      const res = await fetch(sec.liveGetUrl, { cache: "no-store" });
      const elapsed = Math.round(performance.now() - t0);
      const rawText = await res.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep raw text if non-JSON
      }
      setLiveResponses((prev) => ({
        ...prev,
        [sec.id]: {
          url: sec.liveGetUrl!,
          status: res.status,
          ok: res.ok,
          latencyMs: elapsed,
          body: formatted,
          ranAt: new Date().toLocaleTimeString(),
        },
      }));
    } catch (err) {
      const elapsed = Math.round(performance.now() - t0);
      setLiveResponses((prev) => ({
        ...prev,
        [sec.id]: {
          url: sec.liveGetUrl!,
          status: 0,
          ok: false,
          latencyMs: elapsed,
          body: JSON.stringify(
            { error: err instanceof Error ? err.message : "Network request failed" },
            null,
            2,
          ),
          ranAt: new Date().toLocaleTimeString(),
        },
      }));
    } finally {
      setRunningLive(false);
    }
  }

  const activeSnippet = activeSection.snippets[codeLang];
  const activeLiveResponse = liveResponses[activeSection.id] ?? null;

  return (
    <div className="flex flex-col gap-[24px]">
      <PageHead
        eyebrow="INTERACTIVE API, SDK & SOROBAN ABI REFERENCE"
        title="MuxFlow API Documentation"
        description="3-column blueprint reference for CAP-84 REST endpoints, @muxflow/w-compat SDK, MuxFlowTreasury Soroban ABI, and ESP32 hardware POS firmware — with live Testnet execution."
        aside={
          <div className="flex items-center gap-[8px]">
            <Badge tone="live">6 LIVE GET ENDPOINTS</Badge>
            <div className="lg:hidden">
              <label htmlFor="mobile-doc-nav" className="sr-only">
                Jump to documentation section
              </label>
              <select
                id="mobile-doc-nav"
                value={activeId}
                onChange={(e) => {
                  const found = DOC_SECTIONS.find((s) => s.id === e.target.value);
                  if (found) selectSection(found, true);
                }}
                className="wl-field h-[36px] px-[10px] text-[12px]"
              >
                {groupedNav.map((group) => (
                  <optgroup key={group.name} label={group.name}>
                    {group.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.navLabel}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
        }
      />

      {/* 3-Column Arche Blueprint Documentation Layout */}
      <div className="flex flex-col gap-[24px] lg:flex-row lg:items-start">
        {/* Column 1: Left Sticky 220px TOC framed with dashed cobalt right border + <Cross /> active indicator */}
        <nav
          aria-label="API Reference Navigation"
          className="hidden lg:block sticky top-[120px] max-h-[calc(100vh-148px)] w-[220px] shrink-0 overflow-y-auto border-r border-dashed border-arche-line pr-[14px] space-y-[20px]"
        >
          {groupedNav.map((group) => (
            <div key={group.name} className="space-y-[6px]">
              <div className="arche-mono px-[6px] text-[10px] font-semibold tracking-[0.08em] text-arche-accent uppercase">
                {group.name}
              </div>
              <div className="space-y-[2px]">
                {group.items.map((item) => {
                  const isActive = item.id === activeId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectSection(item, true)}
                      className={`arche-mono app-focus flex w-full cursor-pointer items-center justify-between gap-[6px] px-[8px] py-[6px] text-left text-[12px] transition-colors ${
                        isActive
                          ? "bg-app-wash font-semibold text-black"
                          : "text-black/60 hover:bg-black/[0.03] hover:text-black"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-[6px]">
                        <Cross className={isActive ? "" : "opacity-0"} />
                        <span className="truncate">{item.navLabel}</span>
                      </span>
                      {(item.kind === "GET" || item.kind === "POST") && (
                        <span
                          className={`shrink-0 text-[9.5px] font-bold ${
                            item.kind === "GET" ? "text-[#047857]" : "text-arche-accent"
                          }`}
                        >
                          {item.kind}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Column 2: Middle Documentation Prose & Schemas */}
        <div className="min-w-0 flex-1 space-y-[20px]">
          {DOC_SECTIONS.map((sec) => {
            const isActive = sec.id === activeId;
            return (
              <article
                key={sec.id}
                ref={(el) => {
                  sectionRefs.current[sec.id] = el;
                }}
                data-doc-id={sec.id}
                onClick={() => {
                  if (activeId !== sec.id) {
                    setActiveId(sec.id);
                    if (sec.defaultLang) setCodeLang(sec.defaultLang);
                  }
                }}
                className="scroll-mt-[126px] cursor-pointer"
              >
                <Panel
                  eyebrow={`${sec.group.toUpperCase()} · ${sec.persona.toUpperCase()}`}
                  title={sec.title}
                  aside={
                    <div className="flex flex-wrap items-center gap-[6px]">
                      <Badge tone={kindBadgeTone(sec.kind)}>{sec.kind}</Badge>
                      {isActive && <Badge tone="solid">ACTIVE IN TERMINAL</Badge>}
                    </div>
                  }
                  className={isActive ? "bg-app-wash!" : ""}
                >
                  <div className="flex flex-col gap-[16px]">
                    {/* Monospace Endpoint / Signature Bar */}
                    <div className="flex items-center justify-between gap-[10px] border border-dashed border-arche-line bg-white px-[12px] py-[9px]">
                      <code className="arche-mono break-all text-[12px] font-medium text-black">
                        {sec.endpoint}
                      </code>
                      <CopyButton value={sec.endpoint} />
                    </div>

                    <p className="arche-mono text-[13px] leading-[21px] text-app-muted">
                      {sec.summary}
                    </p>

                    {/* CAP-84 / Security Callout */}
                    {sec.callout && (
                      <div
                        className={`arche-mono flex items-start gap-[10px] border border-dashed p-[14px] text-[12px] ${
                          sec.callout.tone === "cap84"
                            ? "border-arche-accent bg-app-wash text-black"
                            : sec.callout.tone === "security"
                              ? "border-app-expired bg-app-expired/10 text-app-expired-ink"
                              : "border-arche-line bg-white text-app-muted"
                        }`}
                      >
                        {sec.callout.tone === "cap84" ? (
                          <Cpu className="mt-[2px] h-4 w-4 shrink-0 text-arche-accent" />
                        ) : sec.callout.tone === "security" ? (
                          <AlertTriangle className="mt-[2px] h-4 w-4 shrink-0 text-app-expired-ink" />
                        ) : (
                          <ShieldCheck className="mt-[2px] h-4 w-4 shrink-0 text-[#059669]" />
                        )}
                        <div className="space-y-[4px]">
                          <div className="font-semibold text-black">{sec.callout.title}</div>
                          <p className="leading-[19px] text-black/80">{sec.callout.body}</p>
                        </div>
                      </div>
                    )}

                    {/* Parameters / Inputs Table */}
                    {sec.params.length > 0 && (
                      <div className="space-y-[8px]">
                        <h3 className="arche-mono text-[11px] font-semibold tracking-[0.08em] text-app-faint uppercase">
                          Parameters / Inputs
                        </h3>
                        <div className="border-t border-dashed border-arche-line pt-[10px]">
                          <Table>
                            <thead>
                              <tr>
                                <th>Name</th>
                                <th>Type</th>
                                <th>Description</th>
                              </tr>
                            </thead>
                            <tbody>
                              {sec.params.map((p) => (
                                <tr key={p.name}>
                                  <td className="align-top font-semibold text-black">
                                    {p.name}
                                    {p.required && (
                                      <span className="ml-[4px] text-app-alert">*</span>
                                    )}
                                  </td>
                                  <td className="align-top text-arche-accent">{p.type}</td>
                                  <td className="align-top whitespace-normal text-[12px] text-app-muted">
                                    {p.description}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        </div>
                      </div>
                    )}

                    {/* Response / Output Fields Table */}
                    {sec.responseFields.length > 0 && (
                      <div className="space-y-[8px]">
                        <h3 className="arche-mono text-[11px] font-semibold tracking-[0.08em] text-app-faint uppercase">
                          Response / Output Fields
                        </h3>
                        <div className="border-t border-dashed border-arche-line pt-[10px]">
                          <Table>
                            <thead>
                              <tr>
                                <th>Field</th>
                                <th>Type</th>
                                <th>Description</th>
                              </tr>
                            </thead>
                            <tbody>
                              {sec.responseFields.map((f) => (
                                <tr key={f.name}>
                                  <td className="align-top font-semibold text-black">{f.name}</td>
                                  <td className="align-top text-[#047857]">{f.type}</td>
                                  <td className="align-top whitespace-normal text-[12px] text-app-muted">
                                    {f.description}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        </div>
                      </div>
                    )}

                    {/* Inline quick trigger for smaller viewports */}
                    {sec.liveGetUrl && (
                      <div className="flex justify-end pt-[4px] xl:hidden">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveId(sec.id);
                            void runLiveGet(sec);
                          }}
                          className="arche-mono app-focus inline-flex h-[34px] cursor-pointer items-center gap-[6px] bg-arche-accent px-[14px] text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>{sec.liveGetLabel ?? `Run Live ${sec.liveGetUrl}`}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </Panel>
              </article>
            );
          })}
        </div>

        {/* Column 3: Right Sticky #111111 Terminal Panel framed with <Square tone="white" /> */}
        <aside className="w-full shrink-0 xl:sticky xl:top-[120px] xl:w-[440px] 2xl:w-[470px]">
          <div className="arche-mono relative bg-[#111111] text-white">
            <Square tone="white" className="pointer-events-none z-[2]" />

            {/* Active Endpoint Header */}
            <div className="relative flex items-center justify-between gap-[10px] border-b border-dashed border-white/25 px-[16px] py-[12px]">
              <div className="min-w-0">
                <div className="flex items-center gap-[8px]">
                  <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate text-[12px] font-semibold text-white">
                    {activeSection.navLabel}
                  </span>
                </div>
                <div className="mt-[3px] truncate text-[11px] text-white/55">
                  {activeSection.endpoint}
                </div>
              </div>
              <CopyButton value={activeSnippet} label="Copy" variant="dark" />
            </div>

            {/* Language Switcher Tabs */}
            <div className="relative flex flex-wrap items-center gap-[4px] border-b border-dashed border-white/25 bg-white/[0.03] px-[12px] py-[8px]">
              {LANG_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCodeLang(tab.id)}
                  className={`arche-mono app-focus cursor-pointer px-[10px] py-[5px] text-[11px] font-semibold uppercase transition-colors ${
                    codeLang === tab.id
                      ? "bg-arche-accent text-white"
                      : "text-white/65 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Code Snippet Body */}
            <pre className="relative max-h-[300px] overflow-auto p-[16px] text-[12px] leading-[19px] text-white">
              <code>{activeSnippet}</code>
            </pre>

            {/* Live Request Runner Footer (Safe GET endpoints) */}
            <div className="relative space-y-[12px] border-t border-dashed border-white/25 bg-white/[0.03] p-[16px]">
              {activeSection.liveGetUrl ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-[10px]">
                    <div className="space-y-[2px]">
                      <div className="text-[11px] font-semibold tracking-[0.06em] text-white uppercase">
                        Live Testnet Request Runner
                      </div>
                      <div className="text-[11px] text-white/55">
                        GET {activeSection.liveGetUrl}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runLiveGet(activeSection)}
                      disabled={runningLive}
                      className="arche-mono app-focus inline-flex h-[34px] cursor-pointer items-center gap-[6px] bg-arche-accent px-[14px] text-[12px] font-semibold text-white transition-colors hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {runningLive ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Running…</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3 fill-current" />
                          <span>{activeSection.liveGetLabel ?? "Run Live Request"}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {activeLiveResponse ? (
                    <div className="border border-dashed border-white/25 bg-black">
                      <div className="flex items-center justify-between gap-[8px] border-b border-dashed border-white/20 px-[12px] py-[7px] text-[11px]">
                        <div className="flex items-center gap-[8px]">
                          <span
                            className={`inline-flex items-center gap-[4px] border px-[6px] py-[1px] font-semibold ${
                              activeLiveResponse.ok
                                ? "border-[#059669] bg-[#059669]/20 text-emerald-300"
                                : "border-app-alert bg-app-alert/20 text-rose-300"
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {activeLiveResponse.status || "ERR"}
                          </span>
                          <span className="text-emerald-300 tabular-nums">
                            {activeLiveResponse.latencyMs} ms
                          </span>
                          <span className="text-white/50">{activeLiveResponse.ranAt}</span>
                        </div>
                        <CopyButton value={activeLiveResponse.body} variant="dark" />
                      </div>
                      <pre className="max-h-[260px] overflow-auto p-[12px] text-[11px] leading-[18px] text-emerald-200">
                        <code>{activeLiveResponse.body}</code>
                      </pre>
                    </div>
                  ) : (
                    <div className="border border-dashed border-white/20 bg-black/60 px-[12px] py-[12px] text-[11px] leading-[18px] text-white/60">
                      Click <strong className="text-white">Run Live Request</strong> to execute a
                      real HTTP call against Stellar Testnet and inspect the live JSON response
                      here.
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-[10px]">
                  <div className="text-[11px] font-semibold tracking-[0.06em] text-white/80 uppercase">
                    Live GET Endpoints Ready to Execute
                  </div>
                  <div className="flex flex-wrap gap-[6px]">
                    {[
                      { id: "api-treasury", label: "/api/treasury" },
                      { id: "api-invoices-list", label: "/api/invoices" },
                      { id: "api-pos-status", label: "/api/pos/status/1001" },
                      { id: "api-reconciler", label: "/api/reconciler" },
                      { id: "api-webhooks", label: "/api/webhooks" },
                      { id: "api-compat-probe", label: "/api/compat/probe" },
                    ].map((ep) => (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => {
                          const found = DOC_SECTIONS.find((s) => s.id === ep.id);
                          if (found) {
                            selectSection(found, true);
                            void runLiveGet(found);
                          }
                        }}
                        className="arche-mono app-focus cursor-pointer border border-dashed border-white/30 bg-white/5 px-[8px] py-[4px] text-[11px] text-emerald-300 transition-colors hover:border-white hover:bg-white/15 hover:text-white"
                      >
                        GET {ep.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
