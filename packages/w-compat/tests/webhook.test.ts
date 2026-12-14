import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { encodeInvoiceAddress } from "../src/strkey.js";
import {
  buildErpWebhookPayload,
  signWebhookPayload,
  verifyWebhookSignature,
} from "../src/webhook.js";

const TREASURY_ID = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const XLM_SAC = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const BLEND_POOL = "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF";
const BUYER_G = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(33)).publicKey();
const SECRET = "whsec_muxflow_test_secret_key_2026";

function makeValidInput() {
  return {
    invoiceId: 1001n,
    treasuryContractId: TREASURY_ID,
    assetCode: "XLM",
    assetContractId: XLM_SAC,
    amountRaw: 250_000_000n, // 25.0000000 XLM
    payer: BUYER_G,
    settlementPath: "direct_w_sweep" as const,
    yield: {
      routed: true,
      adapter: "blend_v2_live" as const,
      poolAddress: BLEND_POOL,
      estimatedApyPct: 5.4,
    },
    ledger: {
      sequence: 6249266,
      txHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    },
    timestamp: "2026-12-15T01:30:00.000Z",
  };
}

describe("webhook (ERP Double-Entry Builder & HMAC-SHA256 Sign/Verify)", () => {
  it("builds a validated double-entry ERP webhook payload with auto-derived W... address", () => {
    const payload = buildErpWebhookPayload(makeValidInput());

    expect(payload.event).toBe("invoice.yield_supplied");
    expect(payload.idempotencyKey).toBe(
      "1001:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(payload.invoice.wAddress).toBe(encodeInvoiceAddress(TREASURY_ID, 1001n));
    expect(payload.invoice.amountFormatted).toBe("25.0000000");
    expect(payload.ledger.explorerUrl).toBe(
      "https://stellar.expert/explorer/testnet/tx/e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(payload.accountingEntries).toEqual([
      {
        account: "1110-Blend-Yield-Treasury",
        debit: "25.0000000",
        credit: "0.0000000",
        currency: "XLM",
      },
      {
        account: "1200-Accounts-Receivable",
        debit: "0.0000000",
        credit: "25.0000000",
        currency: "XLM",
      },
    ]);
  });

  it("accepts balanced multi-line double-entry accounting entries", () => {
    const payload = buildErpWebhookPayload({
      ...makeValidInput(),
      accountingEntries: [
        { account: "1110-Blend-Yield-Treasury", debit: "24.7500000", credit: "0", currency: "XLM" },
        { account: "5100-Network-Settlement-Fee", debit: "0.2500000", credit: "0", currency: "XLM" },
        { account: "1200-Accounts-Receivable", debit: "0", credit: "25.0000000", currency: "XLM" },
      ],
    });

    expect(payload.accountingEntries).toHaveLength(3);
  });

  it("rejects unbalanced double-entry accounting (debit !== credit) and mismatched W... addresses", () => {
    expect(() =>
      buildErpWebhookPayload({
        ...makeValidInput(),
        accountingEntries: [
          { account: "1110-Blend-Yield-Treasury", debit: "25.0000000", credit: "0", currency: "XLM" },
          { account: "1200-Accounts-Receivable", debit: "0", credit: "24.9999999", currency: "XLM" },
        ],
      }),
    ).toThrow(/Double-entry imbalance/i);

    const wrongW = encodeInvoiceAddress(TREASURY_ID, 9999n);
    expect(() =>
      buildErpWebhookPayload({
        ...makeValidInput(),
        wAddress: wrongW,
      }),
    ).toThrow(/does not match invoiceId/i);
  });

  it("signs and verifies HMAC-SHA256 payloads with constant-time comparison", () => {
    const payload = buildErpWebhookPayload(makeValidInput());
    const body = JSON.stringify(payload);
    const now = 1_797_300_000;

    const { signature, timestamp } = signWebhookPayload(body, SECRET, now);
    expect(timestamp).toBe(now);
    expect(signature).toMatch(/^t=1797300000,v1=[0-9a-f]{64}$/);

    // Valid within tolerance
    expect(verifyWebhookSignature(body, signature, SECRET, 300, now)).toBe(true);
    expect(verifyWebhookSignature(body, signature, SECRET, 300, now + 299)).toBe(true);
  });

  it("rejects tampered body, wrong secret, malformed header, and expired replay timestamps", () => {
    const payload = buildErpWebhookPayload(makeValidInput());
    const body = JSON.stringify(payload);
    const signedAt = 1_797_300_000;

    const { signature } = signWebhookPayload(body, SECRET, signedAt);

    // 1. Tampered body
    const tamperedBody = body.replace("25.0000000", "250.0000000");
    expect(verifyWebhookSignature(tamperedBody, signature, SECRET, 300, signedAt)).toBe(false);

    // 2. Wrong secret
    expect(verifyWebhookSignature(body, signature, "whsec_wrong_secret", 300, signedAt)).toBe(false);

    // 3. Expired replay timestamp (older than tolerance window)
    expect(verifyWebhookSignature(body, signature, SECRET, 300, signedAt + 301)).toBe(false);

    // 4. Far-future timestamp replay
    expect(verifyWebhookSignature(body, signature, SECRET, 300, signedAt - 301)).toBe(false);

    // 5. Negative or non-finite toleranceSec rejected (G2-L5 hardening)
    expect(verifyWebhookSignature(body, signature, SECRET, -1, signedAt)).toBe(false);
    expect(verifyWebhookSignature(body, signature, SECRET, Number.NaN, signedAt)).toBe(false);

    // 6. Malformed / truncated / corrupted signature headers
    expect(verifyWebhookSignature(body, "", SECRET, 300, signedAt)).toBe(false);
    expect(verifyWebhookSignature(body, "v1=deadbeef", SECRET, 300, signedAt)).toBe(false);
    expect(verifyWebhookSignature(body, `t=${signedAt},v1=not-hex`, SECRET, 300, signedAt)).toBe(
      false,
    );
    const flippedSig =
      signature.slice(0, -1) + (signature.endsWith("0") ? "1" : "0");
    expect(verifyWebhookSignature(body, flippedSig, SECRET, 300, signedAt)).toBe(false);
  });

  it("supports multiple v1 signatures in header for zero-downtime secret rotation", () => {
    const body = JSON.stringify(buildErpWebhookPayload(makeValidInput()));
    const ts = 1_797_300_000;
    const oldSig = signWebhookPayload(body, "whsec_old_secret", ts).signature.split(",")[1];
    const newSig = signWebhookPayload(body, SECRET, ts).signature.split(",")[1];
    const rotatedHeader = `t=${ts},${oldSig},${newSig}`;

    expect(verifyWebhookSignature(body, rotatedHeader, SECRET, 300, ts)).toBe(true);
  });
});
