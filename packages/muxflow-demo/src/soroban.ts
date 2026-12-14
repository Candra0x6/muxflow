import {
  Account,
  Address,
  Asset,
  Contract,
  Keypair,
  ScInt,
  TransactionBuilder,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { parseSacTransferEvent, type ParsedSacTransferEvent } from "@muxflow/w-compat";
import { TESTNET_DEFAULTS } from "./config.js";

export interface TxSubmissionResult {
  txHash: string;
  ledger: number;
  returnValue?: unknown;
}

export interface TreasurySummaryView {
  admin: string;
  relayer: string;
  invoiceCount: bigint;
}

export interface AssetStatsView {
  asset: string;
  liveBalance: bigint;
  accountedIdle: bigint;
  unallocatedBalance: bigint;
  totalDeposited: bigint;
  totalWithdrawn: bigint;
  routeConfigured: boolean;
  adapterKind: string;
  poolAddress: string;
  autoSupply: boolean;
}

export interface InvoiceRecordView {
  invoiceId: bigint;
  asset: string;
  expectedAmount: bigint;
  paidAmount: bigint;
  payer: string;
  status: string;
  yieldRouted: boolean;
  yieldKind: string;
  settledLedger: number;
  settledTimestamp: bigint;
  settlementPath: number;
}

export interface BlendPositionsView {
  supplyByReserve: Map<number, bigint>;
  collateralByReserve: Map<number, bigint>;
  liabilitiesByReserve: Map<number, bigint>;
}

export function createRpcServer(rpcUrl: string = TESTNET_DEFAULTS.rpcUrl): rpc.Server {
  return new rpc.Server(rpcUrl, {
    allowHttp: rpcUrl.startsWith("http://"),
    timeout: 15000,
  });
}

const READ_SOURCE_KEY = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeEnumName(raw: unknown, labels: readonly string[]): string {
  if (typeof raw === "number" && labels[raw] !== undefined) {
    return labels[raw];
  }
  if (typeof raw === "bigint" && labels[Number(raw)] !== undefined) {
    return labels[Number(raw)] ?? String(raw);
  }
  if (typeof raw === "string") {
    return raw;
  }
  if (Array.isArray(raw) && typeof raw[0] === "string") {
    return raw[0];
  }
  return String(raw);
}

function toBigIntSafe(raw: unknown): bigint {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number") return BigInt(Math.trunc(raw));
  if (typeof raw === "string" && /^-?\d+$/.test(raw)) return BigInt(raw);
  return 0n;
}

/**
 * Funds an ephemeral Testnet account via Friendbot (10,000 XLM).
 */
export async function fundWithFriendbot(publicKey: string): Promise<void> {
  const url = `${TESTNET_DEFAULTS.friendbotUrl}/?addr=${encodeURIComponent(publicKey)}`;
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return;
      }
      const body = await res.text();
      if (body.includes("createAccountAlreadyExist")) {
        return;
      }
      lastError = `HTTP ${res.status}: ${body.slice(0, 160)}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await sleep(600 * attempt);
  }

  throw new Error(`Friendbot funding failed for ${publicKey}: ${lastError ?? "unknown error"}`);
}

/**
 * Performs a zero-fee read-only Soroban contract simulation and returns decoded native JS output.
 */
export async function simulateReadCall(
  server: rpc.Server,
  contractId: string,
  method: string,
  args: xdr.ScVal[] = [],
  sourcePublicKey = READ_SOURCE_KEY,
): Promise<unknown> {
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(new Account(sourcePublicKey, "0"), {
    fee: "100",
    networkPassphrase: TESTNET_DEFAULTS.networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    const errMsg = "error" in sim ? String(sim.error) : "Unknown simulation failure";
    throw new Error(`Read simulation ${contractId}::${method} failed: ${errMsg}`);
  }

  if (!sim.result?.retval) {
    return undefined;
  }

  return scValToNative(sim.result.retval);
}

/**
 * Submits a signed Soroban transaction and polls until ledger finality.
 */
async function submitAndWait(
  server: rpc.Server,
  signedTx: ReturnType<TransactionBuilder["build"]>,
  label: string,
): Promise<TxSubmissionResult> {
  const sendRes = await server.sendTransaction(signedTx);
  if (sendRes.status === "ERROR") {
    throw new Error(
      `${label} rejected by RPC (${sendRes.status}): ${JSON.stringify(sendRes.errorResult ?? "unknown")}`,
    );
  }

  const txHash = sendRes.hash;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const txRes = await server.getTransaction(txHash);
    if (txRes.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return {
        txHash,
        ledger: txRes.ledger,
        returnValue: txRes.returnValue ? scValToNative(txRes.returnValue) : undefined,
      };
    }
    if (txRes.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`${label} failed on-chain (tx=${txHash})`);
    }
    await sleep(1000);
  }

  throw new Error(`${label} timed out awaiting confirmation (tx=${txHash})`);
}

/**
 * Path A: Native CAP-84 SAC transfer directly to a 69-char `W...` address.
 * Zero custom contract ABI needed on the payer side!
 */
export async function sendDirectWTransfer(
  server: rpc.Server,
  buyerKeypair: Keypair,
  wAddress: string,
  amountRaw: bigint,
  asset: Asset = Asset.native(),
): Promise<TxSubmissionResult> {
  const sourceAccount = await server.getAccount(buyerKeypair.publicKey());

  const builtTx = new TransactionBuilder(sourceAccount, {
    fee: "100000",
    networkPassphrase: TESTNET_DEFAULTS.networkPassphrase,
  })
    .addSacTransferOperation(wAddress, asset, amountRaw)
    .setTimeout(60)
    .build();

  // Prepare ensures current Testnet resource fee & footprint accuracy
  const prepared = await server.prepareTransaction(builtTx);
  prepared.sign(buyerKeypair);

  return submitAndWait(server, prepared, "Path A Direct CAP-84 SAC transfer");
}

/**
 * Path B: Atomic `MuxFlowTreasury::pay_invoice(from, to: W..., asset, amount)` call.
 * Settles the invoice on-chain and routes liquidity into live Blend Testnet V2 in 1 tx.
 */
export async function sendAtomicPayInvoice(
  server: rpc.Server,
  buyerKeypair: Keypair,
  treasuryContractId: string,
  wAddress: string,
  assetContractId: string,
  amountRaw: bigint,
): Promise<TxSubmissionResult> {
  const sourceAccount = await server.getAccount(buyerKeypair.publicKey());
  const treasury = new Contract(treasuryContractId);

  const builtTx = new TransactionBuilder(sourceAccount, {
    fee: "100000",
    networkPassphrase: TESTNET_DEFAULTS.networkPassphrase,
  })
    .addOperation(
      treasury.call(
        "pay_invoice",
        Address.fromString(buyerKeypair.publicKey()).toScVal(),
        Address.fromString(wAddress).toScVal(),
        Address.fromString(assetContractId).toScVal(),
        new ScInt(amountRaw).toI128(),
      ),
    )
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(builtTx);
  prepared.sign(buyerKeypair);

  return submitAndWait(server, prepared, "Path B Atomic pay_invoice");
}

export async function readTreasurySummary(
  server: rpc.Server,
  treasuryContractId: string,
  sourcePublicKey?: string,
): Promise<TreasurySummaryView> {
  const raw = (await simulateReadCall(
    server,
    treasuryContractId,
    "get_treasury_summary",
    [],
    sourcePublicKey,
  )) as Record<string, unknown>;

  return {
    admin: String(raw["admin"] ?? ""),
    relayer: String(raw["relayer"] ?? ""),
    invoiceCount: toBigIntSafe(raw["invoice_count"]),
  };
}

export async function readAssetStats(
  server: rpc.Server,
  treasuryContractId: string,
  assetContractId: string,
  sourcePublicKey?: string,
): Promise<AssetStatsView> {
  const raw = (await simulateReadCall(
    server,
    treasuryContractId,
    "get_asset_stats",
    [Address.fromString(assetContractId).toScVal()],
    sourcePublicKey,
  )) as Record<string, unknown>;

  return {
    asset: String(raw["asset"] ?? assetContractId),
    liveBalance: toBigIntSafe(raw["live_balance"]),
    accountedIdle: toBigIntSafe(raw["accounted_idle"]),
    unallocatedBalance: toBigIntSafe(raw["unallocated_balance"]),
    totalDeposited: toBigIntSafe(raw["total_deposited"]),
    totalWithdrawn: toBigIntSafe(raw["total_withdrawn"]),
    routeConfigured: Boolean(raw["route_configured"]),
    adapterKind: decodeEnumName(raw["adapter_kind"], ["None", "BlendV2", "MockVault"]),
    poolAddress: String(raw["pool_address"] ?? ""),
    autoSupply: Boolean(raw["auto_supply"]),
  };
}

export async function readInvoiceRecord(
  server: rpc.Server,
  treasuryContractId: string,
  invoiceId: bigint,
  sourcePublicKey?: string,
): Promise<InvoiceRecordView | null> {
  const raw = await simulateReadCall(
    server,
    treasuryContractId,
    "get_invoice",
    [xdr.ScVal.scvU64(xdr.Uint64.fromString(invoiceId.toString()))],
    sourcePublicKey,
  );

  if (!raw || typeof raw !== "object") {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  return {
    invoiceId: toBigIntSafe(rec["invoice_id"]),
    asset: String(rec["asset"] ?? ""),
    expectedAmount: toBigIntSafe(rec["expected_amount"]),
    paidAmount: toBigIntSafe(rec["paid_amount"]),
    payer: String(rec["payer"] ?? ""),
    status: decodeEnumName(rec["status"], ["Pending", "Paid", "PaidAndYielding"]),
    yieldRouted: Boolean(rec["yield_routed"]),
    yieldKind: decodeEnumName(rec["yield_kind"], ["None", "BlendV2", "MockVault"]),
    settledLedger: Number(rec["settled_ledger"] ?? 0),
    settledTimestamp: toBigIntSafe(rec["settled_timestamp"]),
    settlementPath: Number(rec["settlement_path"] ?? 0),
  };
}

function parseReserveMap(raw: unknown): Map<number, bigint> {
  const out = new Map<number, bigint>();
  if (raw instanceof Map) {
    for (const [k, v] of raw.entries()) {
      out.set(Number(k), toBigIntSafe(v));
    }
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      out.set(Number(k), toBigIntSafe(v));
    }
  }
  return out;
}

export async function readBlendPositions(
  server: rpc.Server,
  blendPoolId: string,
  treasuryContractId: string,
  sourcePublicKey?: string,
): Promise<BlendPositionsView> {
  const raw = (await simulateReadCall(
    server,
    blendPoolId,
    "get_positions",
    [Address.fromString(treasuryContractId).toScVal()],
    sourcePublicKey,
  )) as Record<string, unknown>;

  return {
    supplyByReserve: parseReserveMap(raw["supply"]),
    collateralByReserve: parseReserveMap(raw["collateral"]),
    liabilitiesByReserve: parseReserveMap(raw["liabilities"]),
  };
}

/**
 * Fetches Soroban RPC events for `ledger` filtered precisely to SAC `transfer` events
 * targeting `treasuryContractId` (preventing busy-ledger truncation on native XLM SAC),
 * with short retry backoff in case RPC event indexing briefly lags `getTransaction`.
 */
export async function fetchCap84TransferEvent(
  server: rpc.Server,
  assetContractId: string,
  treasuryContractId: string,
  ledger: number,
  txHash: string,
): Promise<ParsedSacTransferEvent | null> {
  const topicFilter = [
    xdr.ScVal.scvSymbol("transfer").toXDR("base64"),
    "*",
    Address.fromString(treasuryContractId).toScVal().toXDR("base64"),
    "**",
  ];

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const res = await server.getEvents({
      startLedger: ledger,
      endLedger: ledger + 1,
      filters: [
        {
          type: "contract",
          contractIds: [assetContractId],
          topics: [topicFilter],
        },
      ],
      limit: 200,
    });

    for (const ev of res.events) {
      if (ev.txHash !== txHash) {
        continue;
      }
      const parsed = parseSacTransferEvent(ev);
      if (parsed && parsed.isMuxed) {
        return parsed;
      }
    }

    if (attempt < 3) {
      await sleep(1500);
    }
  }

  return null;
}
