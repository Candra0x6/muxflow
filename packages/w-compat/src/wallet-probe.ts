import {
  Account,
  Address,
  Asset,
  Keypair,
  Networks,
  StrKey,
  TransactionBuilder,
  rpc,
} from "@stellar/stellar-sdk";
import {
  decodeInvoiceAddress,
  encodeInvoiceAddress,
  isValidWAddress,
} from "./strkey.js";

export type RecommendedSettlementMode =
  | "direct_w_transfer"
  | "atomic_pay_invoice"
  | "legacy_c_fallback";

export interface WalletCompatResult {
  /** Target identifier, e.g. "stellar-sdk", "soroban-rpc", "freighter", "lobstr". */
  target: string;
  /** Whether the target parses & validates 69-char CAP-84 `W...` (0xb0) StrKeys. */
  supportsWStrkey: boolean;
  /** Whether the target builds/simulates Soroban transactions referencing `W...` (`SC_ADDRESS_TYPE_MUXED_CONTRACT`). */
  supportsWSimulation: boolean;
  /** Recommended MuxFlow settlement path for this target. */
  recommendedMode: RecommendedSettlementMode;
  /** Measured probe latency in milliseconds (0 for static matrix entries). */
  latencyMs: number;
  /** Human-readable compatibility rationale. */
  notes: string;
}

export type KnownWalletId =
  | "freighter"
  | "lobstr"
  | "xbull"
  | "metamask_stellar_snap"
  | "legacy_wallet";

export interface WalletCompatProfile extends WalletCompatResult {
  walletId: KnownWalletId;
  displayName: string;
  minVersion?: string;
  supportsDirectSendUi: boolean;
  supportsSorobanXdrSigning: boolean;
}

/**
 * Curated Protocol 30 "Bell" CAP-84 (`W...`) compatibility matrix across Stellar wallets.
 * Used by MuxFlow's Checkout UI & SDK to route payers cleanly between Path A (direct `W...` SAC transfer),
 * Path B (atomic `pay_invoice` contract call), and legacy `C...` fallback.
 */
export const WALLET_COMPAT_MATRIX: Readonly<Record<KnownWalletId, WalletCompatProfile>> = {
  freighter: {
    walletId: "freighter",
    displayName: "Freighter",
    minVersion: "6.0.1",
    target: "freighter",
    supportsWStrkey: true,
    supportsWSimulation: true,
    supportsDirectSendUi: true,
    supportsSorobanXdrSigning: true,
    recommendedMode: "direct_w_transfer",
    latencyMs: 0,
    notes:
      "Freighter v6+ supports Protocol 30 XDR signing for both direct SAC transfer to W... (Path A) and atomic pay_invoice(to: W...) (Path B).",
  },
  lobstr: {
    walletId: "lobstr",
    displayName: "LOBSTR",
    minVersion: "2.0.0",
    target: "lobstr",
    supportsWStrkey: false,
    supportsWSimulation: true,
    supportsDirectSendUi: false,
    supportsSorobanXdrSigning: true,
    recommendedMode: "atomic_pay_invoice",
    latencyMs: 0,
    notes:
      "LOBSTR signs Soroban invoke-host-function XDR via Stellar Wallets Kit, while classic send-address inputs may reject W... strkeys. Route via atomic pay_invoice.",
  },
  xbull: {
    walletId: "xbull",
    displayName: "xBull Wallet",
    minVersion: "0.4.0",
    target: "xbull",
    supportsWStrkey: false,
    supportsWSimulation: true,
    supportsDirectSendUi: false,
    supportsSorobanXdrSigning: true,
    recommendedMode: "atomic_pay_invoice",
    latencyMs: 0,
    notes:
      "xBull signs Protocol 30 Soroban XDR payloads cleanly; manual send forms may still validate G.../M... only. Route via atomic pay_invoice.",
  },
  metamask_stellar_snap: {
    walletId: "metamask_stellar_snap",
    displayName: "MetaMask Stellar Snap",
    minVersion: "0.3.0",
    target: "metamask_stellar_snap",
    supportsWStrkey: false,
    supportsWSimulation: true,
    supportsDirectSendUi: false,
    supportsSorobanXdrSigning: true,
    recommendedMode: "atomic_pay_invoice",
    latencyMs: 0,
    notes:
      "MetaMask Stellar Snap (@metamask/connect-stellar) signs assembled Soroban transactions cleanly. Use atomic pay_invoice for one-click UX.",
  },
  legacy_wallet: {
    walletId: "legacy_wallet",
    displayName: "Legacy Wallets & Centralized Exchanges",
    target: "legacy_wallet",
    supportsWStrkey: false,
    supportsWSimulation: false,
    supportsDirectSendUi: false,
    supportsSorobanXdrSigning: false,
    recommendedMode: "legacy_c_fallback",
    latencyMs: 0,
    notes:
      "Pre-CAP-84 wallets and exchanges reject 69-char W... addresses (0xb0). Present base C... fallback or QR deep-link to a Protocol 30 compatible wallet.",
  },
} as const;

/**
 * Computes the optimal MuxFlow settlement mode from a wallet or RPC compatibility probe result.
 */
export function recommendSettlementMode(
  compat: Pick<WalletCompatResult, "supportsWStrkey" | "supportsWSimulation">,
): RecommendedSettlementMode {
  if (compat.supportsWStrkey && compat.supportsWSimulation) {
    return "direct_w_transfer";
  }
  if (compat.supportsWStrkey || compat.supportsWSimulation) {
    return "atomic_pay_invoice";
  }
  return "legacy_c_fallback";
}

/**
 * Deterministic native XLM Testnet SAC used as a synthetic contract ID for local SDK probing.
 */
const PROBE_CONTRACT_ID = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const PROBE_INVOICE_ID = 1001n;

/**
 * Runs a live, zero-network compatibility self-test against the loaded `@stellar/stellar-sdk`
 * runtime to verify CAP-84 `W...` StrKey encoding/decoding, `Address` XDR round-trip, and
 * `TransactionBuilder.addSacTransferOperation` support.
 */
export function probeSdkWCompat(): WalletCompatResult {
  const start = performance.now();

  let supportsWStrkey = false;
  let supportsWSimulation = false;
  const issues: string[] = [];

  let sampleW = "";
  try {
    sampleW = encodeInvoiceAddress(PROBE_CONTRACT_ID, PROBE_INVOICE_ID);
    const valid = StrKey.isValidMuxedContract(sampleW);
    const decoded = decodeInvoiceAddress(sampleW);
    const addr = Address.fromString(sampleW);
    const scValRoundtrip = Address.fromScVal(addr.toScVal()).toString();

    if (
      valid &&
      sampleW.length === 69 &&
      sampleW.startsWith("W") &&
      decoded.contractId === PROBE_CONTRACT_ID &&
      decoded.invoiceId === PROBE_INVOICE_ID &&
      addr.type === "muxedContract" &&
      scValRoundtrip === sampleW
    ) {
      supportsWStrkey = true;
    } else {
      issues.push("StrKey/Address CAP-84 round-trip mismatch");
    }
  } catch (err) {
    issues.push(`StrKey check failed: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (supportsWStrkey) {
    try {
      const dummySource = Keypair.random().publicKey();
      const tx = new TransactionBuilder(new Account(dummySource, "0"), {
        fee: "100",
        networkPassphrase: Networks.TESTNET,
      })
        .addSacTransferOperation(sampleW, Asset.native(), "10000000")
        .setTimeout(30)
        .build();

      const xdrEnvelope = tx.toXDR();
      if (typeof xdrEnvelope === "string" && xdrEnvelope.length > 0 && tx.operations.length === 1) {
        supportsWSimulation = true;
      } else {
        issues.push("SAC transfer XDR serialization produced empty envelope");
      }
    } catch (err) {
      issues.push(
        `SAC transfer builder failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const latencyMs = Number((performance.now() - start).toFixed(2));
  const recommendedMode = recommendSettlementMode({
    supportsWStrkey,
    supportsWSimulation,
  });

  const notes =
    issues.length === 0
      ? "Loaded @stellar/stellar-sdk passed CAP-84 W... StrKey (0xb0), Address ScVal round-trip, and addSacTransferOperation XDR construction."
      : `SDK probe issues: ${issues.join("; ")}`;

  return {
    target: "stellar-sdk",
    supportsWStrkey,
    supportsWSimulation,
    recommendedMode,
    latencyMs,
    notes,
  };
}

export interface ProbeRpcOptions {
  /** Network passphrase matching the target RPC (defaults to Stellar Testnet). */
  networkPassphrase?: string;
  /** Request timeout in milliseconds (defaults to 8000). */
  timeoutMs?: number;
}

/**
 * Probes a live Soroban RPC endpoint to confirm Protocol 30+ support and verify that the
 * server accepts `SC_ADDRESS_TYPE_MUXED_CONTRACT` (`W...`) in `simulateTransaction`.
 */
export async function probeRpcWCompat(
  rpcUrl: string,
  sampleWAddress: string,
  opts: ProbeRpcOptions = {},
): Promise<WalletCompatResult> {
  const start = performance.now();

  if (!isValidWAddress(sampleWAddress)) {
    return {
      target: "soroban-rpc",
      supportsWStrkey: false,
      supportsWSimulation: false,
      recommendedMode: "legacy_c_fallback",
      latencyMs: Number((performance.now() - start).toFixed(2)),
      notes: "Provided sampleWAddress is not a valid 69-character CAP-84 W... address.",
    };
  }

  const networkPassphrase = opts.networkPassphrase ?? Networks.TESTNET;
  const timeout = opts.timeoutMs ?? 8000;

  try {
    const server = new rpc.Server(rpcUrl, {
      allowHttp: rpcUrl.startsWith("http://"),
      timeout,
    });

    const latest = await server.getLatestLedger();
    const protocolVersion = Number(latest.protocolVersion);
    const protocolSupportsCap84 = Number.isFinite(protocolVersion) && protocolVersion >= 30;

    // Build a minimal SAC transfer targeting sampleWAddress and ask RPC to simulate it.
    // Even if the ephemeral dummy source account is unfunded (returning a host/account error),
    // a Protocol 30 RPC parses SC_ADDRESS_TYPE_MUXED_CONTRACT without an XDR decode rejection.
    const dummySource = Keypair.random().publicKey();
    const probeTx = new TransactionBuilder(new Account(dummySource, "0"), {
      fee: "100",
      networkPassphrase,
    })
      .addSacTransferOperation(sampleWAddress, Asset.native(), "1")
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(probeTx);
    const simErrorText =
      "error" in sim && typeof sim.error === "string" ? sim.error : "";

    const rejectedXdr =
      /xdr|invalid.*address|unknown.*scaddress|muxed.*contract.*unsupported/i.test(simErrorText);

    const supportsWStrkey = protocolSupportsCap84;
    const supportsWSimulation = protocolSupportsCap84 && !rejectedXdr;
    const recommendedMode = recommendSettlementMode({
      supportsWStrkey,
      supportsWSimulation,
    });

    const latencyMs = Number((performance.now() - start).toFixed(2));
    const notes = supportsWSimulation
      ? `RPC ${rpcUrl} is on Protocol ${latest.protocolVersion} (ledger ${latest.sequence}) and accepted CAP-84 W... XDR simulation.`
      : `RPC ${rpcUrl} reported Protocol ${latest.protocolVersion}${simErrorText ? ` (${simErrorText})` : ""}.`;

    return {
      target: "soroban-rpc",
      supportsWStrkey,
      supportsWSimulation,
      recommendedMode,
      latencyMs,
      notes,
    };
  } catch (err) {
    const latencyMs = Number((performance.now() - start).toFixed(2));
    return {
      target: "soroban-rpc",
      supportsWStrkey: false,
      supportsWSimulation: false,
      recommendedMode: "legacy_c_fallback",
      latencyMs,
      notes: `RPC probe failed for ${rpcUrl}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
