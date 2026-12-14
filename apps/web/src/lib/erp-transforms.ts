import type { ErpWebhookPayload } from "@muxflow/w-compat";

export interface ErpFormatBundle {
  canonical: ErpWebhookPayload;
  jurnalMekari: Record<string, unknown>;
  xero: Record<string, unknown>;
  quickbooks: Record<string, unknown>;
}

/**
 * Transforms a canonical @muxflow/w-compat ErpWebhookPayload into the exact
 * Jurnal by Mekari (ID), Xero, and QuickBooks Online double-entry structures
 * shipped in packages/w-compat/templates/.
 */
export function buildErpFormatBundle(payload: ErpWebhookPayload): ErpFormatBundle {
  const debitLine = payload.accountingEntries[0] ?? {
    account: "1110-Blend-Yield-Treasury",
    debit: payload.invoice.amountFormatted,
    credit: "0.0000000",
    currency: payload.invoice.assetCode,
  };
  const creditLine = payload.accountingEntries[1] ?? {
    account: "1200-Accounts-Receivable",
    debit: "0.0000000",
    credit: payload.invoice.amountFormatted,
    currency: payload.invoice.assetCode,
  };

  const jurnalMekari = {
    $template: "jurnal-mekari-id",
    muxflowEvent: payload.event,
    idempotencyKey: payload.idempotencyKey,
    jurnalReceivePayment: {
      receive_payment: {
        transaction_date: payload.timestamp,
        custom_id: `MUXFLOW-INV-${payload.invoice.invoiceId}`,
        deposit_to_name: `1-10101 Kas & Treasury Stellar Blend (${payload.invoice.assetCode})`,
        payment_method_name: "Stellar Protocol 30 CAP-84 (W...)",
        is_draft: false,
        memo: `Pelunasan Ekspor Kopi INV-${payload.invoice.invoiceId} | W=${payload.invoice.wAddress} | Yield=${payload.yield.adapter} | TX=${payload.ledger.txHash}`,
        records_attributes: [
          {
            transaction_no: `INV-${payload.invoice.invoiceId}`,
            amount: payload.invoice.amountFormatted,
          },
        ],
      },
    },
    doubleEntryJournalPreview: [
      {
        kodeAkun: "1-10101",
        namaAkun: `Kas & Treasury Yield Blend (${debitLine.account})`,
        debit: debitLine.debit,
        kredit: debitLine.credit,
        mataUang: debitLine.currency,
      },
      {
        kodeAkun: "1-10200",
        namaAkun: `Piutang Usaha Ekspor (${creditLine.account})`,
        debit: creditLine.debit,
        kredit: creditLine.credit,
        mataUang: creditLine.currency,
      },
    ],
    auditTrail: {
      network: payload.network,
      ledgerSequence: payload.ledger.sequence,
      txHash: payload.ledger.txHash,
      explorerUrl: payload.ledger.explorerUrl,
    },
  };

  const xero = {
    $template: "xero-invoice-paid",
    muxflowEvent: payload.event,
    idempotencyHeader: {
      "Idempotency-Key": payload.idempotencyKey,
    },
    xeroPayload: {
      Payments: [
        {
          Invoice: {
            InvoiceNumber: `INV-${payload.invoice.invoiceId}`,
          },
          Account: {
            Code: debitLine.account,
          },
          Date: payload.timestamp,
          Amount: payload.invoice.amountFormatted,
          CurrencyCode: payload.invoice.assetCode,
          Reference: `Stellar CAP-84 W=${payload.invoice.wAddress} | TX=${payload.ledger.txHash} | Yield=${payload.yield.adapter}`,
          IsReconciled: true,
          Status: "AUTHORISED",
        },
      ],
    },
    reconciliationMetadata: {
      network: payload.network,
      settlementPath: payload.invoice.settlementPath,
      treasuryContractId: payload.invoice.treasuryContractId,
      payer: payload.invoice.payer,
      yieldRouted: payload.yield.routed,
      yieldPoolAddress: payload.yield.poolAddress,
      explorerUrl: payload.ledger.explorerUrl,
    },
  };

  const quickbooks = {
    $template: "quickbooks-payment",
    muxflowEvent: payload.event,
    idempotencyKey: payload.idempotencyKey,
    quickBooksPayment: {
      TotalAmt: payload.invoice.amountFormatted,
      TxnDate: payload.timestamp,
      CurrencyRef: {
        value: payload.invoice.assetCode,
      },
      CustomerRef: {
        value: payload.invoice.payer,
        name: `Stellar Payer (${payload.invoice.payer.slice(0, 8)}…)`,
      },
      DepositToAccountRef: {
        name: debitLine.account,
      },
      PaymentRefNum: `STELLAR-${payload.invoice.invoiceId}`,
      PrivateNote: `MuxFlow CAP-84 Settlement | W=${payload.invoice.wAddress} | Path=${payload.invoice.settlementPath} | Yield=${payload.yield.adapter} (${payload.yield.poolAddress}) | Ledger=${payload.ledger.sequence} | Explorer=${payload.ledger.explorerUrl}`,
      Line: [
        {
          Amount: payload.invoice.amountFormatted,
          LinkedTxn: [
            {
              TxnId: payload.invoice.invoiceId,
              TxnType: "Invoice",
            },
          ],
        },
      ],
    },
  };

  return {
    canonical: payload,
    jurnalMekari,
    xero,
    quickbooks,
  };
}
