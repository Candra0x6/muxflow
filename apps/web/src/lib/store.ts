import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import {
  buildErpWebhookPayload,
  encodeInvoiceAddress,
  signWebhookPayload,
  verifyWebhookSignature,
  type ErpWebhookPayload,
  type SettlementPath,
  type YieldAdapterKind,
} from "@muxflow/w-compat";
import { ASSETS, TESTNET_CONFIG, txExplorerUrl, type AssetKey } from "./config";

export type InvoiceStatusKind = "PENDING" | "PAID" | "PAID_AND_YIELDING";

export interface StoredInvoice {
  invoiceId: string;
  wAddress: string;
  treasuryContractId: string;
  assetKey: AssetKey;
  assetCode: string;
  assetContractId: string;
  amountRaw: string;
  amountFormatted: string;
  buyerName: string;
  destinationCity: string;
  reference: string;
  status: InvoiceStatusKind;
  settlementPath: SettlementPath | null;
  yieldAdapter: YieldAdapterKind;
  yieldBadge: "LIVE BLEND V2" | "MOCK VAULT — TESTNET FALLBACK";
  poolAddress: string;
  estimatedApyPct: number;
  payer: string | null;
  txHash: string | null;
  directTransferTxHash?: string | null;
  explorerUrl: string | null;
  settledLedger: number | null;
  createdAt: string;
  settledAt: string | null;
  webhookId: string | null;
}

export interface StoredWebhookDelivery {
  id: string;
  invoiceId: string;
  event: string;
  idempotencyKey: string;
  deliveredAt: string;
  httpStatus: number;
  signatureHeader: string;
  signingSecretHint: string;
  verified: boolean;
  rawBody: string;
  payload: ErpWebhookPayload;
}

export const DEMO_WEBHOOK_SECRET = "whsec_muxflow_testnet_cap84_demo";

const DATA_DIR = path.join(process.cwd(), ".data");
const INVOICES_FILE = path.join(DATA_DIR, "invoices.json");
const WEBHOOKS_FILE = path.join(DATA_DIR, "webhooks.json");

let memoryInvoices: StoredInvoice[] | null = null;
let memoryWebhooks: StoredWebhookDelivery[] | null = null;

function ensureDataDir(): boolean {
  try {
    if (!existsSync(DATA_DIR)) {
      mkdirSync(DATA_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

function buildSeedData(): {
  invoices: StoredInvoice[];
  webhooks: StoredWebhookDelivery[];
} {
  const treasury = TESTNET_CONFIG.contracts.muxflowTreasuryId;
  const buyer = TESTNET_CONFIG.accounts.demoBuyerPublicKey;
  const txs = TESTNET_CONFIG.verifiedTxHashes;

  const w1001 = encodeInvoiceAddress(treasury, 1001n);
  const w1002 = encodeInvoiceAddress(treasury, 1002n);
  const w1003 = encodeInvoiceAddress(treasury, 1003n);

  const seedInvoices: StoredInvoice[] = [
    {
      invoiceId: "1001",
      wAddress: w1001,
      treasuryContractId: treasury,
      assetKey: "XLM",
      assetCode: "XLM",
      assetContractId: ASSETS.XLM.sacContractId,
      amountRaw: "250000000",
      amountFormatted: "25.0000000",
      buyerName: "Rotterdam Roasters B.V.",
      destinationCity: "Rotterdam, NL",
      reference: "PO-RTM-2026-1001 · Central Java Washed Arabica (500 kg)",
      status: "PAID_AND_YIELDING",
      settlementPath: "atomic_pay_invoice",
      yieldAdapter: "blend_v2_live",
      yieldBadge: "LIVE BLEND V2",
      poolAddress: ASSETS.XLM.poolAddress,
      estimatedApyPct: ASSETS.XLM.estimatedApyPct,
      payer: buyer,
      txHash: txs.pathBAtomicPayInvoice,
      explorerUrl: txExplorerUrl(txs.pathBAtomicPayInvoice),
      settledLedger: 1200001,
      createdAt: "2026-12-14T16:40:00.000Z",
      settledAt: "2026-12-14T16:41:12.000Z",
      webhookId: "wh_inv_1001",
    },
    {
      invoiceId: "1002",
      wAddress: w1002,
      treasuryContractId: treasury,
      assetKey: "XLM",
      assetCode: "XLM",
      assetContractId: ASSETS.XLM.sacContractId,
      amountRaw: "150000000",
      amountFormatted: "15.0000000",
      buyerName: "Hamburg Kaffee Kontor GmbH",
      destinationCity: "Hamburg, DE",
      reference: "PO-HAM-2026-1002 · Mount Sindoro Natural Lot #14 (320 kg)",
      status: "PAID_AND_YIELDING",
      settlementPath: "direct_w_sweep",
      yieldAdapter: "blend_v2_live",
      yieldBadge: "LIVE BLEND V2",
      poolAddress: ASSETS.XLM.poolAddress,
      estimatedApyPct: ASSETS.XLM.estimatedApyPct,
      payer: buyer,
      txHash: txs.pathAReconcileSweep,
      directTransferTxHash: txs.pathADirectTransfer,
      explorerUrl: txExplorerUrl(txs.pathAReconcileSweep),
      settledLedger: 1200015,
      createdAt: "2026-12-14T16:45:00.000Z",
      settledAt: "2026-12-14T16:46:18.000Z",
      webhookId: "wh_inv_1002",
    },
    {
      invoiceId: "1003",
      wAddress: w1003,
      treasuryContractId: treasury,
      assetKey: "USDT0",
      assetCode: "USDT0",
      assetContractId: ASSETS.USDT0.sacContractId,
      amountRaw: "500000000",
      amountFormatted: "50.0000000",
      buyerName: "Zurich Alpine Roastery AG",
      destinationCity: "Zurich, CH",
      reference: "PO-ZRH-2026-1003 · Temanggung Honey Micro-Lot (200 kg)",
      status: "PAID_AND_YIELDING",
      settlementPath: "atomic_pay_invoice",
      yieldAdapter: "mock_vault_fallback",
      yieldBadge: "MOCK VAULT — TESTNET FALLBACK",
      poolAddress: ASSETS.USDT0.poolAddress,
      estimatedApyPct: ASSETS.USDT0.estimatedApyPct,
      payer: buyer,
      txHash: txs.usdt0MockVaultPayInvoice,
      explorerUrl: txExplorerUrl(txs.usdt0MockVaultPayInvoice),
      settledLedger: 1200032,
      createdAt: "2026-12-14T16:50:00.000Z",
      settledAt: "2026-12-14T16:51:05.000Z",
      webhookId: "wh_inv_1003",
    },
  ];

  const seedWebhooks: StoredWebhookDelivery[] = seedInvoices.map((inv) =>
    createSignedWebhookRecord(inv, {
      id: inv.webhookId ?? `wh_inv_${inv.invoiceId}`,
      timestamp: inv.settledAt ?? new Date().toISOString(),
    }),
  );

  return { invoices: seedInvoices, webhooks: seedWebhooks };
}

export function createSignedWebhookRecord(
  invoice: StoredInvoice,
  opts?: {
    id?: string;
    secret?: string;
    timestamp?: string;
    ledgerSequence?: number;
    txHash?: string;
    payer?: string;
  },
): StoredWebhookDelivery {
  const secret = opts?.secret ?? DEMO_WEBHOOK_SECRET;
  const txHash = opts?.txHash ?? invoice.txHash ?? TESTNET_CONFIG.verifiedTxHashes.pathBAtomicPayInvoice;
  const payer = opts?.payer ?? invoice.payer ?? TESTNET_CONFIG.accounts.demoBuyerPublicKey;
  const sequence = opts?.ledgerSequence ?? invoice.settledLedger ?? 0;

  const payload = buildErpWebhookPayload({
    event: invoice.status === "PAID_AND_YIELDING" ? "invoice.yield_supplied" : "invoice.reconciled",
    timestamp: opts?.timestamp ?? new Date().toISOString(),
    network: "testnet",
    invoiceId: invoice.invoiceId,
    wAddress: invoice.wAddress,
    treasuryContractId: invoice.treasuryContractId,
    assetCode: invoice.assetCode,
    assetContractId: invoice.assetContractId,
    amountRaw: invoice.amountRaw,
    payer,
    settlementPath: invoice.settlementPath ?? "atomic_pay_invoice",
    yield: {
      routed: invoice.status === "PAID_AND_YIELDING",
      adapter: invoice.yieldAdapter,
      poolAddress: invoice.poolAddress,
      estimatedApyPct: invoice.estimatedApyPct,
    },
    ledger: {
      sequence,
      txHash,
      explorerUrl: txExplorerUrl(txHash),
    },
  });

  const rawBody = JSON.stringify(payload);
  const signed = signWebhookPayload(rawBody, secret);
  const verified = verifyWebhookSignature(rawBody, signed.signature, secret, 300, signed.timestamp);

  return {
    id: opts?.id ?? `wh_${invoice.invoiceId}_${signed.timestamp}`,
    invoiceId: invoice.invoiceId,
    event: payload.event,
    idempotencyKey: payload.idempotencyKey,
    deliveredAt: payload.timestamp,
    httpStatus: 200,
    signatureHeader: signed.signature,
    signingSecretHint: `${secret.slice(0, 14)}…`,
    verified,
    rawBody,
    payload,
  };
}

function loadStore(): { invoices: StoredInvoice[]; webhooks: StoredWebhookDelivery[] } {
  if (memoryInvoices && memoryWebhooks) {
    return { invoices: memoryInvoices, webhooks: memoryWebhooks };
  }

  const canWrite = ensureDataDir();
  if (canWrite && existsSync(INVOICES_FILE) && existsSync(WEBHOOKS_FILE)) {
    try {
      const invs = JSON.parse(readFileSync(INVOICES_FILE, "utf8")) as StoredInvoice[];
      const whs = JSON.parse(readFileSync(WEBHOOKS_FILE, "utf8")) as StoredWebhookDelivery[];
      if (Array.isArray(invs) && Array.isArray(whs)) {
        memoryInvoices = invs;
        memoryWebhooks = whs;
        return { invoices: invs, webhooks: whs };
      }
    } catch {
      // Fall through to re-seed cleanly
    }
  }

  const seeded = buildSeedData();
  memoryInvoices = seeded.invoices;
  memoryWebhooks = seeded.webhooks;
  persistStore();
  return seeded;
}

function persistStore(): void {
  if (!ensureDataDir()) return;
  try {
    if (memoryInvoices) {
      writeFileSync(INVOICES_FILE, JSON.stringify(memoryInvoices, null, 2) + "\n", "utf8");
    }
    if (memoryWebhooks) {
      writeFileSync(WEBHOOKS_FILE, JSON.stringify(memoryWebhooks, null, 2) + "\n", "utf8");
    }
  } catch {
    // Non-fatal in read-only environments; in-memory state stays live
  }
}

export function listInvoices(): StoredInvoice[] {
  const { invoices } = loadStore();
  return [...invoices].sort((a, b) => {
    const ai = BigInt(a.invoiceId);
    const bi = BigInt(b.invoiceId);
    return bi > ai ? 1 : bi < ai ? -1 : 0;
  });
}

export function getInvoiceById(invoiceId: string): StoredInvoice | undefined {
  const { invoices } = loadStore();
  return invoices.find((inv) => inv.invoiceId === invoiceId);
}

export function nextSuggestedInvoiceId(): string {
  const { invoices } = loadStore();
  let maxId = 1041n;
  for (const inv of invoices) {
    try {
      const id = BigInt(inv.invoiceId);
      if (id > maxId) maxId = id;
    } catch {
      // Ignore malformed IDs
    }
  }
  return (maxId + 1n).toString();
}

export function upsertInvoice(invoice: StoredInvoice): StoredInvoice {
  const { invoices } = loadStore();
  const idx = invoices.findIndex((i) => i.invoiceId === invoice.invoiceId);
  if (idx >= 0) {
    invoices[idx] = invoice;
  } else {
    invoices.push(invoice);
  }
  persistStore();
  return invoice;
}

export function listWebhooks(): StoredWebhookDelivery[] {
  const { webhooks } = loadStore();
  return [...webhooks].sort((a, b) => b.deliveredAt.localeCompare(a.deliveredAt));
}

export function getWebhookByInvoiceId(invoiceId: string): StoredWebhookDelivery | undefined {
  const { webhooks } = loadStore();
  return webhooks.find((w) => w.invoiceId === invoiceId);
}

export function saveWebhookDelivery(delivery: StoredWebhookDelivery): StoredWebhookDelivery {
  const { webhooks } = loadStore();
  const idx = webhooks.findIndex((w) => w.id === delivery.id || w.idempotencyKey === delivery.idempotencyKey);
  if (idx >= 0) {
    webhooks[idx] = delivery;
  } else {
    webhooks.unshift(delivery);
  }
  persistStore();
  return delivery;
}
