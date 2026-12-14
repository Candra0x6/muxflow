import { createHmac, timingSafeEqual } from "node:crypto";
import { StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";
import {
  decodeInvoiceAddress,
  encodeInvoiceAddress,
  isValidWAddress,
  normalizeInvoiceId,
} from "./strkey.js";

export type WebhookEventType =
  | "invoice.reconciled"
  | "invoice.yield_supplied"
  | "treasury.withdrawn";

export type SettlementPath = "direct_w_sweep" | "atomic_pay_invoice";
export type YieldAdapterKind = "blend_v2_live" | "mock_vault_fallback" | "none";

export interface AccountingEntry {
  /** Chart-of-accounts code and label, e.g. "1110-Blend-Yield-Treasury" or "1200-Accounts-Receivable". */
  account: string;
  /** Unsigned fixed-point decimal string, e.g. "25.0000000" or "0.0000000". */
  debit: string;
  /** Unsigned fixed-point decimal string, e.g. "0.0000000" or "25.0000000". */
  credit: string;
  currency: string;
}

export interface ErpWebhookPayload {
  event: WebhookEventType;
  /** Deterministic idempotency key (`${invoiceId}:${txHash}`). */
  idempotencyKey: string;
  /** ISO-8601 UTC timestamp. */
  timestamp: string;
  network: "testnet" | "mainnet";
  invoice: {
    invoiceId: string;
    wAddress: string;
    treasuryContractId: string;
    assetCode: string;
    assetContractId: string;
    amountRaw: string;
    amountFormatted: string;
    payer: string;
    settlementPath: SettlementPath;
  };
  yield: {
    routed: boolean;
    adapter: YieldAdapterKind;
    poolAddress: string;
    estimatedApyPct?: number;
  };
  ledger: {
    sequence: number;
    txHash: string;
    explorerUrl: string;
  };
  accountingEntries: AccountingEntry[];
}

export interface BuildWebhookInput {
  event?: WebhookEventType;
  timestamp?: string;
  network?: "testnet" | "mainnet";
  invoiceId: bigint | number | string;
  /** Optional: auto-derived from `treasuryContractId` + `invoiceId` when omitted; verified if provided. */
  wAddress?: string;
  treasuryContractId: string;
  assetCode: string;
  assetContractId: string;
  /** Raw integer amount in smallest asset units (7 decimals on Stellar). */
  amountRaw: bigint | string;
  /** Decimal places for formatting `amountRaw` (default: 7). */
  decimals?: number;
  /** Optional explicit formatted amount; computed from `amountRaw` + `decimals` when omitted. */
  amountFormatted?: string;
  payer: string;
  settlementPath: SettlementPath;
  yield: {
    routed: boolean;
    adapter: YieldAdapterKind;
    poolAddress: string;
    estimatedApyPct?: number;
  };
  ledger: {
    sequence: number;
    txHash: string;
    explorerUrl?: string;
  };
  /** Optional custom double-entry lines; auto-generated & balanced if omitted. */
  accountingEntries?: AccountingEntry[];
}

const DECIMAL_RE = /^\d+(?:\.\d+)?$/;
const DECIMAL_SCALE = 18;

/**
 * Parses a non-negative decimal string into an exact 18-decimal-place scaled BigInt.
 * Prevents IEEE-754 floating-point drift in double-entry balance checks.
 */
function parseExactDecimal(value: string, label: string): bigint {
  if (!DECIMAL_RE.test(value)) {
    throw new RangeError(`Invalid decimal amount for ${label}: "${value}"`);
  }
  const [wholePart = "0", fracPart = ""] = value.split(".");
  if (fracPart.length > DECIMAL_SCALE) {
    throw new RangeError(
      `Decimal precision for ${label} exceeds ${DECIMAL_SCALE} fractional digits: "${value}"`,
    );
  }
  const paddedFrac = fracPart.padEnd(DECIMAL_SCALE, "0");
  return BigInt(wholePart) * 10n ** BigInt(DECIMAL_SCALE) + BigInt(paddedFrac);
}

/**
 * Formats a raw integer amount (in stroops / 7 decimals) into a canonical fixed-point decimal string.
 */
export function formatTokenAmount(amountRaw: bigint | string, decimals = 7): string {
  const rawStr = typeof amountRaw === "bigint" ? amountRaw.toString() : amountRaw;
  if (!/^\d+$/.test(rawStr)) {
    throw new RangeError(`amountRaw must be a non-negative integer, received "${rawStr}"`);
  }
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new RangeError(`decimals must be an integer between 0 and 18, received ${decimals}`);
  }
  const value = BigInt(rawStr);
  if (decimals === 0) {
    return value.toString();
  }
  const divisor = 10n ** BigInt(decimals);
  const whole = value / divisor;
  const frac = (value % divisor).toString().padStart(decimals, "0");
  return `${whole.toString()}.${frac}`;
}

export const AccountingEntrySchema = z.object({
  account: z.string().min(1),
  debit: z.string().regex(DECIMAL_RE, "debit must be an unsigned decimal string"),
  credit: z.string().regex(DECIMAL_RE, "credit must be an unsigned decimal string"),
  currency: z.string().min(1),
});

export const ErpWebhookPayloadSchema = z
  .object({
    event: z.enum(["invoice.reconciled", "invoice.yield_supplied", "treasury.withdrawn"]),
    idempotencyKey: z.string().min(3),
    timestamp: z.iso.datetime(),
    network: z.enum(["testnet", "mainnet"]),
    invoice: z.object({
      invoiceId: z.string().regex(/^\d+$/, "invoiceId must be an unsigned decimal u64"),
      wAddress: z.string().refine(isValidWAddress, "wAddress must be a valid CAP-84 W... StrKey"),
      treasuryContractId: z
        .string()
        .refine((v) => StrKey.isValidContract(v), "treasuryContractId must be a valid C... StrKey"),
      assetCode: z.string().min(1).max(16),
      assetContractId: z
        .string()
        .refine((v) => StrKey.isValidContract(v), "assetContractId must be a valid C... StrKey"),
      amountRaw: z.string().regex(/^\d+$/, "amountRaw must be a non-negative integer string"),
      amountFormatted: z.string().regex(DECIMAL_RE, "amountFormatted must be an unsigned decimal"),
      payer: z
        .string()
        .refine(
          (v) =>
            StrKey.isValidEd25519PublicKey(v) ||
            StrKey.isValidMed25519PublicKey(v) ||
            StrKey.isValidContract(v) ||
            StrKey.isValidMuxedContract(v),
          "payer must be a valid Stellar address",
        ),
      settlementPath: z.enum(["direct_w_sweep", "atomic_pay_invoice"]),
    }),
    yield: z.object({
      routed: z.boolean(),
      adapter: z.enum(["blend_v2_live", "mock_vault_fallback", "none"]),
      poolAddress: z.string(),
      estimatedApyPct: z.number().finite().nonnegative().optional(),
    }),
    ledger: z.object({
      sequence: z.number().int().nonnegative(),
      txHash: z.string().min(1),
      explorerUrl: z.string().url(),
    }),
    accountingEntries: z.array(AccountingEntrySchema).min(2),
  })
  .superRefine((data, ctx) => {
    // 1. Verify W... matches treasuryContractId and invoiceId
    try {
      const decoded = decodeInvoiceAddress(data.invoice.wAddress);
      if (decoded.contractId !== data.invoice.treasuryContractId) {
        ctx.addIssue({
          code: "custom",
          path: ["invoice", "wAddress"],
          message: "wAddress base contract does not match treasuryContractId",
        });
      }
      if (decoded.invoiceId.toString() !== data.invoice.invoiceId) {
        ctx.addIssue({
          code: "custom",
          path: ["invoice", "invoiceId"],
          message: "wAddress embedded muxed ID does not match invoiceId",
        });
      }
    } catch {
      // Handled by wAddress field refinement
    }

    // 2. Verify double-entry accounting balance per currency (sum(debit) === sum(credit) > 0)
    const totalsByCurrency = new Map<string, { debit: bigint; credit: bigint }>();
    for (let i = 0; i < data.accountingEntries.length; i += 1) {
      const entry = data.accountingEntries[i];
      if (!entry) continue;
      let debitScaled: bigint;
      let creditScaled: bigint;
      try {
        debitScaled = parseExactDecimal(entry.debit, `accountingEntries[${i}].debit`);
        creditScaled = parseExactDecimal(entry.credit, `accountingEntries[${i}].credit`);
      } catch (err) {
        ctx.addIssue({
          code: "custom",
          path: ["accountingEntries", i],
          message: err instanceof Error ? err.message : "Invalid decimal in accounting entry",
        });
        return;
      }

      if (debitScaled > 0n && creditScaled > 0n) {
        ctx.addIssue({
          code: "custom",
          path: ["accountingEntries", i],
          message: "Single accounting line cannot have both non-zero debit and non-zero credit",
        });
      }

      const acc = totalsByCurrency.get(entry.currency) ?? { debit: 0n, credit: 0n };
      acc.debit += debitScaled;
      acc.credit += creditScaled;
      totalsByCurrency.set(entry.currency, acc);
    }

    for (const [currency, totals] of totalsByCurrency.entries()) {
      if (totals.debit !== totals.credit) {
        ctx.addIssue({
          code: "custom",
          path: ["accountingEntries"],
          message: `Double-entry imbalance for ${currency}: total debit !== total credit`,
        });
      }
      if (totals.debit === 0n) {
        ctx.addIssue({
          code: "custom",
          path: ["accountingEntries"],
          message: `Double-entry total for ${currency} must be greater than zero`,
        });
      }
    }
  });

/**
 * Assembles and strictly validates a MuxFlow ERP reconciliation webhook payload,
 * including automatic balanced double-entry ledger lines when not explicitly provided.
 */
export function buildErpWebhookPayload(input: BuildWebhookInput): ErpWebhookPayload {
  const normalizedInvoiceId = normalizeInvoiceId(input.invoiceId);
  const invoiceIdStr = normalizedInvoiceId.toString();

  const wAddress =
    input.wAddress ?? encodeInvoiceAddress(input.treasuryContractId, normalizedInvoiceId);

  const amountRawStr =
    typeof input.amountRaw === "bigint" ? input.amountRaw.toString() : input.amountRaw;
  const decimals = input.decimals ?? 7;
  const amountFormatted = input.amountFormatted ?? formatTokenAmount(amountRawStr, decimals);
  const zeroFormatted = formatTokenAmount(0n, decimals);

  const network = input.network ?? "testnet";
  const explorerSegment = network === "mainnet" ? "public" : "testnet";
  const explorerUrl =
    input.ledger.explorerUrl ??
    `https://stellar.expert/explorer/${explorerSegment}/tx/${input.ledger.txHash}`;

  const defaultDebitAccount = input.yield.routed
    ? input.yield.adapter === "blend_v2_live"
      ? "1110-Blend-Yield-Treasury"
      : "1115-Mock-Yield-Treasury"
    : "1100-Stellar-Treasury-Cash";

  const accountingEntries: AccountingEntry[] = input.accountingEntries ?? [
    {
      account: defaultDebitAccount,
      debit: amountFormatted,
      credit: zeroFormatted,
      currency: input.assetCode,
    },
    {
      account: "1200-Accounts-Receivable",
      debit: zeroFormatted,
      credit: amountFormatted,
      currency: input.assetCode,
    },
  ];

  const candidate: ErpWebhookPayload = {
    event: input.event ?? (input.yield.routed ? "invoice.yield_supplied" : "invoice.reconciled"),
    idempotencyKey: `${invoiceIdStr}:${input.ledger.txHash}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
    network,
    invoice: {
      invoiceId: invoiceIdStr,
      wAddress,
      treasuryContractId: input.treasuryContractId,
      assetCode: input.assetCode,
      assetContractId: input.assetContractId,
      amountRaw: amountRawStr,
      amountFormatted,
      payer: input.payer,
      settlementPath: input.settlementPath,
    },
    yield: {
      routed: input.yield.routed,
      adapter: input.yield.adapter,
      poolAddress: input.yield.poolAddress,
      ...(input.yield.estimatedApyPct !== undefined
        ? { estimatedApyPct: input.yield.estimatedApyPct }
        : {}),
    },
    ledger: {
      sequence: input.ledger.sequence,
      txHash: input.ledger.txHash,
      explorerUrl,
    },
    accountingEntries,
  };

  return ErpWebhookPayloadSchema.parse(candidate);
}

/**
 * Signs a raw JSON webhook body with HMAC-SHA256 using Stripe-style replay-protected headers:
 * `t=<unix_seconds>,v1=<hex_hmac_sha256>`.
 */
export function signWebhookPayload(
  payload: string,
  secret: string,
  timestamp?: number,
): {
  signature: string;
  timestamp: number;
} {
  if (typeof payload !== "string") {
    throw new TypeError("Webhook payload must be a serialized string");
  }
  if (typeof secret !== "string" || secret.length === 0) {
    throw new TypeError("Webhook signing secret must be a non-empty string");
  }

  const ts = timestamp ?? Math.floor(Date.now() / 1000);
  if (!Number.isInteger(ts) || ts < 0) {
    throw new RangeError(`Webhook timestamp must be a non-negative integer unix epoch (seconds), received ${ts}`);
  }

  const signedContent = `${ts}.${payload}`;
  const digest = createHmac("sha256", secret).update(signedContent, "utf8").digest("hex");

  return {
    signature: `t=${ts},v1=${digest}`,
    timestamp: ts,
  };
}

/**
 * Verifies a `t=<ts>,v1=<hex_hmac_sha256>` webhook signature header using constant-time
 * `crypto.timingSafeEqual` and enforces replay timestamp tolerance (default: 300 seconds).
 */
export function verifyWebhookSignature(
  payload: string,
  header: string,
  secret: string,
  toleranceSec = 300,
  nowSec?: number,
): boolean {
  if (
    typeof payload !== "string" ||
    typeof header !== "string" ||
    typeof secret !== "string" ||
    secret.length === 0 ||
    header.length === 0 ||
    typeof toleranceSec !== "number" ||
    !Number.isFinite(toleranceSec) ||
    toleranceSec < 0
  ) {
    return false;
  }

  const parts = header.split(",").map((p) => p.trim()).filter(Boolean);
  let timestampStr: string | null = null;
  const v1Signatures: string[] = [];

  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) {
      return false;
    }
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === "t") {
      if (timestampStr !== null) {
        return false;
      }
      timestampStr = val;
    } else if (key === "v1") {
      v1Signatures.push(val);
    }
  }

  if (timestampStr === null || !/^\d+$/.test(timestampStr) || v1Signatures.length === 0) {
    return false;
  }

  const ts = Number(timestampStr);
  if (!Number.isSafeInteger(ts) || ts < 0) {
    return false;
  }

  const now = nowSec ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > toleranceSec) {
    return false;
  }

  const expectedHex = createHmac("sha256", secret)
    .update(`${ts}.${payload}`, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  for (const sig of v1Signatures) {
    if (!/^[0-9a-f]{64}$/i.test(sig)) {
      continue;
    }
    const providedBuf = Buffer.from(sig, "hex");
    if (providedBuf.length === expectedBuf.length && timingSafeEqual(expectedBuf, providedBuf)) {
      return true;
    }
  }

  return false;
}
