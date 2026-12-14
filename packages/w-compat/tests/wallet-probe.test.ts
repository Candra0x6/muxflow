import { describe, expect, it } from "vitest";
import {
  WALLET_COMPAT_MATRIX,
  probeRpcWCompat,
  probeSdkWCompat,
  recommendSettlementMode,
} from "../src/wallet-probe.js";

describe("wallet-probe (Protocol 30 W... Compatibility Matrix & SDK Probe)", () => {
  it("verifies live @stellar/stellar-sdk 17.5.0 CAP-84 W... support", () => {
    const result = probeSdkWCompat();

    expect(result.target).toBe("stellar-sdk");
    expect(result.supportsWStrkey).toBe(true);
    expect(result.supportsWSimulation).toBe(true);
    expect(result.recommendedMode).toBe("direct_w_transfer");
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(result.notes).toMatch(/CAP-84 W\.\.\./);
  });

  it("exposes compatibility profiles for Freighter, Lobstr, xBull, MetaMask Stellar Snap, and legacy wallets", () => {
    expect(WALLET_COMPAT_MATRIX.freighter.recommendedMode).toBe("direct_w_transfer");
    expect(WALLET_COMPAT_MATRIX.lobstr.recommendedMode).toBe("atomic_pay_invoice");
    expect(WALLET_COMPAT_MATRIX.xbull.recommendedMode).toBe("atomic_pay_invoice");
    expect(WALLET_COMPAT_MATRIX.metamask_stellar_snap.recommendedMode).toBe("atomic_pay_invoice");
    expect(WALLET_COMPAT_MATRIX.legacy_wallet.recommendedMode).toBe("legacy_c_fallback");
  });

  it("computes settlement recommendations consistently from capability flags", () => {
    expect(
      recommendSettlementMode({ supportsWStrkey: true, supportsWSimulation: true }),
    ).toBe("direct_w_transfer");
    expect(
      recommendSettlementMode({ supportsWStrkey: false, supportsWSimulation: true }),
    ).toBe("atomic_pay_invoice");
    expect(
      recommendSettlementMode({ supportsWStrkey: true, supportsWSimulation: false }),
    ).toBe("atomic_pay_invoice");
    expect(
      recommendSettlementMode({ supportsWStrkey: false, supportsWSimulation: false }),
    ).toBe("legacy_c_fallback");
  });

  it("rejects non-W... addresses cleanly in probeRpcWCompat without throwing", async () => {
    const res = await probeRpcWCompat(
      "https://soroban-testnet.stellar.org",
      "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    );

    expect(res.target).toBe("soroban-rpc");
    expect(res.supportsWStrkey).toBe(false);
    expect(res.supportsWSimulation).toBe(false);
    expect(res.recommendedMode).toBe("legacy_c_fallback");
    expect(res.notes).toMatch(/not a valid/i);
  });
});
