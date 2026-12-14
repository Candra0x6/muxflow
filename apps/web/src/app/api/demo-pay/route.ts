import { NextResponse } from "next/server";
import { z } from "zod";
import { U64_MAX } from "@muxflow/w-compat";
import { ASSETS, TESTNET_CONFIG, decimalToStroops } from "@/lib/config";
import { executeLiveDemoPayInvoice } from "@/lib/stellar-server";
import {
  createSignedWebhookRecord,
  getInvoiceById,
  nextSuggestedInvoiceId,
  saveWebhookDelivery,
  upsertInvoice,
  type StoredInvoice,
} from "@/lib/store";

export const dynamic = "force-dynamic";

const MAX_DEMO_STROOPS = 5_000_000_000n; // 500 XLM

function isValidU64Input(val: string | number): boolean {
  try {
    if (typeof val === "number") {
      if (!Number.isSafeInteger(val) || val < 0) return false;
      return BigInt(val) <= U64_MAX;
    }
    if (!/^\d+$/.test(val)) return false;
    const bi = BigInt(val);
    return bi >= 0n && bi <= U64_MAX;
  } catch {
    return false;
  }
}

function isValidDemoAmountXlm(val: string | number): boolean {
  try {
    const str = typeof val === "number" ? String(val) : val.trim();
    if (!/^\d+(?:\.\d{1,7})?$/.test(str)) return false;
    const stroops = decimalToStroops(str, 7);
    return stroops > 0n && stroops <= MAX_DEMO_STROOPS;
  } catch {
    return false;
  }
}

const DemoPaySchema = z.object({
  invoiceId: z
    .union([z.string().regex(/^\d+$/), z.number().int().nonnegative()])
    .refine(
      isValidU64Input,
      `invoiceId must be an unsigned 64-bit integer (0..${U64_MAX.toString()})`,
    )
    .optional(),
  amountXlm: z
    .union([
      z.string().regex(/^\d+(?:\.\d{1,7})?$/, "amountXlm must be a positive decimal (up to 7 decimals)"),
      z.number().finite(),
    ])
    .refine(
      isValidDemoAmountXlm,
      "amountXlm must be > 0 and <= 500 XLM (with up to 7 decimal places)",
    )
    .optional(),
  buyerName: z.string().trim().max(120).optional(),
  reference: z.string().trim().max(160).optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  try {
    const parsed = DemoPaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid demo-pay payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const invoiceId =
      parsed.data.invoiceId !== undefined
        ? String(parsed.data.invoiceId)
        : nextSuggestedInvoiceId();

    const existing = getInvoiceById(invoiceId);
    if (existing && existing.status !== "PENDING") {
      return NextResponse.json(
        {
          ok: false,
          error: `Invoice #${invoiceId} is already settled on-chain. Generate a new invoice ID first.`,
        },
        { status: 409 },
      );
    }

    const amountXlm =
      parsed.data.amountXlm !== undefined
        ? String(parsed.data.amountXlm)
        : existing && existing.assetKey === "XLM"
          ? existing.amountFormatted
          : "5";

    if (!isValidDemoAmountXlm(amountXlm)) {
      return NextResponse.json(
        { ok: false, error: "amountXlm must be > 0 and <= 500 XLM" },
        { status: 400 },
      );
    }

    const result = await executeLiveDemoPayInvoice(invoiceId, amountXlm);
    const nowIso = new Date().toISOString();

    const updatedInvoice: StoredInvoice = {
      invoiceId,
      wAddress: result.wAddress,
      treasuryContractId: TESTNET_CONFIG.contracts.muxflowTreasuryId,
      assetKey: "XLM",
      assetCode: "XLM",
      assetContractId: ASSETS.XLM.sacContractId,
      amountRaw: result.amountRaw,
      amountFormatted: result.amountFormatted,
      buyerName: parsed.data.buyerName ?? existing?.buyerName ?? "Testnet Demo Buyer (Friendbot)",
      destinationCity: existing?.destinationCity ?? "Live Testnet POS",
      reference: parsed.data.reference ?? existing?.reference ?? `Counter POS Order #${invoiceId}`,
      status: "PAID_AND_YIELDING",
      settlementPath: "atomic_pay_invoice",
      yieldAdapter: "blend_v2_live",
      yieldBadge: "LIVE BLEND V2",
      poolAddress: ASSETS.XLM.poolAddress,
      estimatedApyPct: ASSETS.XLM.estimatedApyPct,
      payer: result.payer,
      txHash: result.txHash,
      explorerUrl: result.explorerUrl,
      settledLedger: result.ledger,
      createdAt: existing?.createdAt ?? nowIso,
      settledAt: nowIso,
      webhookId: null,
    };

    const webhook = createSignedWebhookRecord(updatedInvoice, {
      timestamp: nowIso,
      ledgerSequence: result.ledger,
      txHash: result.txHash,
      payer: result.payer,
    });
    saveWebhookDelivery(webhook);

    updatedInvoice.webhookId = webhook.id;
    upsertInvoice(updatedInvoice);

    return NextResponse.json({
      ok: true,
      invoiceId,
      txHash: result.txHash,
      ledger: result.ledger,
      explorerUrl: result.explorerUrl,
      wAddress: result.wAddress,
      toMuxedId: result.toMuxedId,
      payer: result.payer,
      amountFormatted: result.amountFormatted,
      yieldAdapter: "blend_v2_live",
      yieldBadge: "LIVE BLEND V2",
      invoice: updatedInvoice,
      webhook,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Live Testnet demo payment failed",
      },
      { status: 500 },
    );
  }
}
