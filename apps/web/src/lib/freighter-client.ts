"use client";

import {
  Address,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from "@stellar/stellar-sdk";
import {
  getAddress,
  getNetworkDetails,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import { TESTNET_CONFIG, decimalToStroops, txExplorerUrl } from "./config";

export interface FreighterState {
  installed: boolean;
  connected: boolean;
  publicKey: string | null;
  network: string | null;
  networkPassphrase: string | null;
  isTestnet: boolean;
}

export async function checkFreighterConnection(): Promise<FreighterState> {
  try {
    const conn = await isConnected();
    if (!conn.isConnected) {
      return {
        installed: false,
        connected: false,
        publicKey: null,
        network: null,
        networkPassphrase: null,
        isTestnet: false,
      };
    }

    const [addrRes, netRes] = await Promise.all([getAddress(), getNetworkDetails()]);
    const pk = addrRes.address && addrRes.address.length > 0 ? addrRes.address : null;
    const netPass = netRes.networkPassphrase ?? null;
    return {
      installed: true,
      connected: Boolean(pk),
      publicKey: pk,
      network: netRes.network ?? null,
      networkPassphrase: netPass,
      isTestnet: netPass === TESTNET_CONFIG.network.networkPassphrase,
    };
  } catch {
    return {
      installed: false,
      connected: false,
      publicKey: null,
      network: null,
      networkPassphrase: null,
      isTestnet: false,
    };
  }
}

export async function connectFreighterWallet(): Promise<FreighterState> {
  const conn = await isConnected();
  if (!conn.isConnected) {
    throw new Error(
      "Freighter browser extension not detected. Install Freighter v6+ or use the 1-Click Testnet Demo Buyer.",
    );
  }
  const access = await requestAccess();
  if (access.error) {
    throw new Error(String(access.error.message ?? "Freighter access rejected"));
  }
  const netRes = await getNetworkDetails();
  const netPass = netRes.networkPassphrase ?? null;
  return {
    installed: true,
    connected: Boolean(access.address),
    publicKey: access.address || null,
    network: netRes.network ?? null,
    networkPassphrase: netPass,
    isTestnet: netPass === TESTNET_CONFIG.network.networkPassphrase,
  };
}

async function submitSignedXdr(signedXdr: string): Promise<{ txHash: string; ledger: number; explorerUrl: string }> {
  const server = new rpc.Server(TESTNET_CONFIG.network.rpcUrl);
  const tx = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);
  const sendRes = await server.sendTransaction(tx);
  if (sendRes.status === "ERROR") {
    throw new Error(`Soroban RPC rejected transaction: ${JSON.stringify(sendRes.errorResult ?? sendRes)}`);
  }

  for (let i = 0; i < 30; i += 1) {
    const res = await server.getTransaction(sendRes.hash);
    if (res.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return {
        txHash: sendRes.hash,
        ledger: res.ledger,
        explorerUrl: txExplorerUrl(sendRes.hash),
      };
    }
    if (res.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`Transaction failed on Stellar Testnet (${sendRes.hash})`);
    }
    await new Promise((r) => setTimeout(r, 1200));
  }

  throw new Error(`Timed out waiting for transaction ${sendRes.hash}`);
}

export async function payInvoiceWithFreighter(params: {
  payerPublicKey: string;
  wAddress: string;
  assetContractId: string;
  amountDecimal: string;
}): Promise<{ txHash: string; ledger: number; explorerUrl: string }> {
  const server = new rpc.Server(TESTNET_CONFIG.network.rpcUrl);
  const account = await server.getAccount(params.payerPublicKey);
  const treasury = new Contract(TESTNET_CONFIG.contracts.muxflowTreasuryId);
  const amountStroops = decimalToStroops(params.amountDecimal, 7);

  const rawTx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      treasury.call(
        "pay_invoice",
        new Address(params.payerPublicKey).toScVal(),
        Address.fromString(params.wAddress).toScVal(),
        new Address(params.assetContractId).toScVal(),
        nativeToScVal(amountStroops, { type: "i128" }),
      ),
    )
    .setTimeout(60)
    .build();

  const sim = await server.simulateTransaction(rawTx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`Simulation error: ${sim.error}`);
  }

  const assembled = rpc.assembleTransaction(rawTx, sim).build();
  const signed = await signTransaction(assembled.toXDR(), {
    networkPassphrase: Networks.TESTNET,
    address: params.payerPublicKey,
  });

  if (signed.error || !signed.signedTxXdr) {
    throw new Error(String(signed.error?.message ?? "Freighter cancelled signing"));
  }

  return submitSignedXdr(signed.signedTxXdr);
}

export async function withdrawYieldWithFreighter(params: {
  adminPublicKey: string;
  assetContractId: string;
  amountDecimal: string;
  destination: string;
}): Promise<{ txHash: string; ledger: number; explorerUrl: string }> {
  const server = new rpc.Server(TESTNET_CONFIG.network.rpcUrl);
  const account = await server.getAccount(params.adminPublicKey);
  const treasury = new Contract(TESTNET_CONFIG.contracts.muxflowTreasuryId);
  const amountStroops = decimalToStroops(params.amountDecimal, 7);

  const rawTx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      treasury.call(
        "withdraw_yield",
        new Address(params.assetContractId).toScVal(),
        nativeToScVal(amountStroops, { type: "i128" }),
        new Address(params.destination).toScVal(),
      ),
    )
    .setTimeout(60)
    .build();

  const sim = await server.simulateTransaction(rawTx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`Withdraw simulation failed (must be treasury admin): ${sim.error}`);
  }

  const assembled = rpc.assembleTransaction(rawTx, sim).build();
  const signed = await signTransaction(assembled.toXDR(), {
    networkPassphrase: Networks.TESTNET,
    address: params.adminPublicKey,
  });

  if (signed.error || !signed.signedTxXdr) {
    throw new Error(String(signed.error?.message ?? "Freighter cancelled signing"));
  }

  return submitSignedXdr(signed.signedTxXdr);
}
