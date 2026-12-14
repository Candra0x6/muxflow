import { NextResponse } from "next/server";
import { U64_MAX, encodeInvoiceAddress } from "@muxflow/w-compat";
import { ASSETS, TESTNET_CONFIG, getAssetBySac, stroopsToFixed7 } from "@/lib/config";
import { readOnChainInvoice } from "@/lib/stellar-server";
import {
  createSignedWebhookRecord,
  getInvoiceById,
  getWebhookByInvoiceId,
  saveWebhookDelivery,
  upsertInvoice,
  type StoredInvoice,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json(
      { ok: false, error: `Invalid invoice id "${id}": must be an unsigned integer` },
      { status: 400 },
    );
  }

  const idBig = BigInt(id);
  if (idBig < 0n || idBig > U64_MAX) {
    return NextResponse.json(
      { ok: false, error: `Invoice id "${id}" exceeds uint64 max (${U64_MAX.toString()})` },
      { status: 400 },
    );
  }

  try {
    const treasuryId = TESTNET_CONFIG.contracts.muxflowTreasuryId;
    const wAddress = encodeInvoiceAddress(treasuryId, BigInt(id));
    let stored = getInvoiceById(id);
    const onChain = await readOnChainInvoice(id);

    if (onChain && onChain.status !== "PENDING") {
      const matchedAsset = getAssetBySac(onChain.asset) ?? ASSETS.XLM;
      const merged: StoredInvoice = stored
        ? {
            ...stored,
            status: onChain.status,
            payer: onChain.payer || stored.payer,
            settledLedger: onChain.settledLedger > 0 ? onChain.settledLedger : stored.settledLedger,
            settlementPath: onChain.settlementPath ?? stored.settlementPath ?? "atomic_pay_invoice",
            yieldAdapter:
              onChain.yieldKind !== "none" ? onChain.yieldKind : stored.yieldAdapter,
            settledAt:
              stored.settledAt ??
              (onChain.settledTimestamp > 0
                ? new Date(onChain.settledTimestamp * 1000).toISOString()
                : new Date().toISOString()),
          }
        : {
            invoiceId: id,
            wAddress,
            treasuryContractId: treasuryId,
            assetKey: matchedAsset.key,
            assetCode: matchedAsset.symbol,
            assetContractId: matchedAsset.sacContractId,
            amountRaw: onChain.paidAmountRaw,
            amountFormatted: stroopsToFixed7(onChain.paidAmountRaw, 7),
            buyerName: "On-Chain CAP-84 Payer",
            destinationCity: "Stellar Testnet",
            reference: `On-Chain Invoice #${id}`,
            status: onChain.status,
            settlementPath: onChain.settlementPath ?? "atomic_pay_invoice",
            yieldAdapter:
              onChain.yieldKind !== "none"
                ? onChain.yieldKind
                : matchedAsset.yieldRoute === "blend_v2"
                  ? "blend_v2_live"
                  : "mock_vault_fallback",
            yieldBadge: matchedAsset.badge,
            poolAddress: matchedAsset.poolAddress,
            estimatedApyPct: matchedAsset.estimatedApyPct,
            payer: onChain.payer,
            txHash: null,
            explorerUrl: null,
            settledLedger: onChain.settledLedger,
            createdAt: new Date().toISOString(),
            settledAt:
              onChain.settledTimestamp > 0
                ? new Date(onChain.settledTimestamp * 1000).toISOString()
                : new Date().toISOString(),
            webhookId: null,
          };

      if (!merged.webhookId) {
        const wh = createSignedWebhookRecord(merged);
        saveWebhookDelivery(wh);
        merged.webhookId = wh.id;
      }

      stored = upsertInvoice(merged);
    }

    const webhook = getWebhookByInvoiceId(id);
    const status = stored?.status ?? onChain?.status ?? "PENDING";
    const compactSt =
      status === "PAID_AND_YIELDING" ? "PAID_YIELD" : status === "PAID" ? "PAID" : "PENDING";

    return NextResponse.json(
      {
        id: Number(id),
        invoiceId: id,
        status,
        st: compactSt,
        w: wAddress,
        wAddress,
        toMuxedId: id,
        assetCode: stored?.assetCode ?? "XLM",
        amountFormatted: stored?.amountFormatted ?? "0.0000000",
        payer: stored?.payer ?? onChain?.payer ?? null,
        txHash: stored?.txHash ?? null,
        explorerUrl: stored?.explorerUrl ?? null,
        settledLedger: stored?.settledLedger ?? onChain?.settledLedger ?? null,
        yieldAdapter: stored?.yieldAdapter ?? "blend_v2_live",
        yieldBadge: stored?.yieldBadge ?? "LIVE BLEND V2",
        apy: stored?.estimatedApyPct ?? 5.2,
        webhookDelivered: Boolean(webhook),
        webhookSignature: webhook?.signatureHeader ?? null,
        webhookVerified: webhook?.verified ?? false,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to query POS status" },
      { status: 500 },
    );
  }
}
