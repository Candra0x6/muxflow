import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { U64_MAX, encodeInvoiceAddress } from "@muxflow/w-compat";
import {
  ASSETS,
  TESTNET_CONFIG,
  decimalToStroops,
  stroopsToFixed7,
  type AssetKey,
} from "@/lib/config";
import { readOnChainInvoice } from "@/lib/stellar-server";
import {
  createSignedWebhookRecord,
  getInvoiceById,
  listInvoices,
  nextSuggestedInvoiceId,
  saveWebhookDelivery,
  upsertInvoice,
  type StoredInvoice,
} from "@/lib/store";

export const dynamic = "force-dynamic";

function isValidU64(val: string | number): boolean {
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

const CreateInvoiceSchema = z.object({
  invoiceId: z
    .union([z.string().regex(/^\d+$/, "invoiceId must be an unsigned integer"), z.number().int().nonnegative()])
    .refine(isValidU64, `invoiceId must be within uint64 bounds (0..${U64_MAX.toString()})`)
    .optional(),
  assetKey: z.enum(["XLM", "USDC_BLEND", "USDC_CIRCLE", "EURC", "USDT0"]).default("XLM"),
  amount: z.string().regex(/^\d+(?:\.\d{1,7})?$/, "amount must be a positive decimal with up to 7 decimals"),
  buyerName: z.string().trim().min(1).max(120).default("Counter Walk-In Buyer"),
  destinationCity: z.string().trim().max(80).default("Central Java POS"),
  reference: z.string().trim().max(160).default("Specialty Coffee Order"),
});

export async function GET() {
  try {
    const invoices = listInvoices();

    // Sync pending or seeded invoices against live Stellar Testnet state in parallel
    const synced = await Promise.all(
      invoices.map(async (inv) => {
        const onChain = await readOnChainInvoice(inv.invoiceId);
        if (!onChain) return inv;

        const changed =
          onChain.status !== inv.status ||
          (onChain.settledLedger > 0 && onChain.settledLedger !== inv.settledLedger) ||
          (onChain.payer && onChain.payer !== inv.payer);

        if (!changed) return inv;

        const updated: StoredInvoice = {
          ...inv,
          status: onChain.status,
          payer: onChain.payer || inv.payer,
          settledLedger: onChain.settledLedger > 0 ? onChain.settledLedger : inv.settledLedger,
          settlementPath: onChain.settlementPath ?? inv.settlementPath,
          yieldAdapter:
            onChain.yieldKind !== "none" ? onChain.yieldKind : inv.yieldAdapter,
          settledAt:
            inv.settledAt ??
            (onChain.settledTimestamp > 0
              ? new Date(onChain.settledTimestamp * 1000).toISOString()
              : new Date().toISOString()),
        };

        if (updated.status !== "PENDING" && !updated.webhookId) {
          const wh = createSignedWebhookRecord(updated);
          saveWebhookDelivery(wh);
          updated.webhookId = wh.id;
        }

        upsertInvoice(updated);
        return updated;
      }),
    );

    return NextResponse.json(
      {
        treasuryContractId: TESTNET_CONFIG.contracts.muxflowTreasuryId,
        nextInvoiceId: nextSuggestedInvoiceId(),
        count: synced.length,
        invoices: synced,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load invoices" },
      { status: 500 },
    );
  }
}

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
    const parsed = CreateInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const assetKey = data.assetKey as AssetKey;
    const asset = ASSETS[assetKey];
    const amountRaw = decimalToStroops(data.amount, asset.decimals);
    if (amountRaw <= 0n) {
      return NextResponse.json({ ok: false, error: "Amount must be greater than zero" }, { status: 400 });
    }

    const invoiceId =
      data.invoiceId !== undefined ? String(data.invoiceId) : nextSuggestedInvoiceId();

    const existing = getInvoiceById(invoiceId);
    if (existing && existing.status !== "PENDING") {
      return NextResponse.json(
        { ok: false, error: `Invoice #${invoiceId} is already settled on-chain. Pick a fresh invoice ID.` },
        { status: 409 },
      );
    }

    const treasuryId = TESTNET_CONFIG.contracts.muxflowTreasuryId;
    const wAddress = encodeInvoiceAddress(treasuryId, BigInt(invoiceId));

    const invoice: StoredInvoice = {
      invoiceId,
      wAddress,
      treasuryContractId: treasuryId,
      assetKey,
      assetCode: asset.symbol,
      assetContractId: asset.sacContractId,
      amountRaw: amountRaw.toString(),
      amountFormatted: stroopsToFixed7(amountRaw, asset.decimals),
      buyerName: data.buyerName,
      destinationCity: data.destinationCity,
      reference: data.reference,
      status: "PENDING",
      settlementPath: null,
      yieldAdapter: asset.yieldRoute === "blend_v2" ? "blend_v2_live" : "mock_vault_fallback",
      yieldBadge: asset.badge,
      poolAddress: asset.poolAddress,
      estimatedApyPct: asset.estimatedApyPct,
      payer: null,
      txHash: null,
      explorerUrl: null,
      settledLedger: null,
      createdAt: new Date().toISOString(),
      settledAt: null,
      webhookId: null,
    };

    upsertInvoice(invoice);

    const qrDataUrl = await QRCode.toDataURL(wAddress, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
      color: {
        dark: "#090D16",
        light: "#FFFFFF",
      },
    });

    return NextResponse.json(
      {
        ok: true,
        invoiceId: invoice.invoiceId,
        wAddress: invoice.wAddress,
        qrDataUrl,
        yieldAdapter: invoice.yieldAdapter,
        yieldBadge: invoice.yieldBadge,
        invoice,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to create CAP-84 invoice" },
      { status: 500 },
    );
  }
}
