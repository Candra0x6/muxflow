import {
  Address,
  Contract,
  Keypair,
  ScInt,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { parseSacTransferEvent } from "../src/events.js";
import { U64_MAX, encodeInvoiceAddress } from "../src/strkey.js";

const XLM_SAC = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const TREASURY_CONTRACT = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const BUYER_G = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(11)).publicKey();
const OTHER_G = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(22)).publicKey();

function buildCap84MapScVal(amount: bigint, toMuxedId: bigint): xdr.ScVal {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("amount"),
      val: new ScInt(amount).toI128(),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("to_muxed_id"),
      val: xdr.ScVal.scvU64(xdr.Uint64.fromString(toMuxedId.toString())),
    }),
  ]);
}

describe("events (CAP-67 / CAP-84 SAC Transfer Event Parser)", () => {
  it("parses an xdr.ScVal CAP-84 Map { amount, to_muxed_id } EventResponse and reconstructs W...", () => {
    const invoiceId = 1001n;
    const amount = 250_000_000n; // 25 XLM

    const rawEvent = {
      id: "0006249266-0000000001",
      type: "contract",
      ledger: 6249266,
      ledgerClosedAt: "2026-12-15T01:00:00Z",
      transactionIndex: 0,
      operationIndex: 0,
      txHash: "abc123cap84hash",
      contractId: new Contract(XLM_SAC),
      topic: [
        nativeToScVal("transfer", { type: "symbol" }),
        Address.fromString(BUYER_G).toScVal(),
        Address.fromString(TREASURY_CONTRACT).toScVal(),
        nativeToScVal("native", { type: "string" }),
      ],
      value: buildCap84MapScVal(amount, invoiceId),
    };

    const parsed = parseSacTransferEvent(rawEvent);
    expect(parsed).not.toBeNull();
    expect(parsed).toEqual({
      txHash: "abc123cap84hash",
      ledger: 6249266,
      assetContractId: XLM_SAC,
      from: BUYER_G,
      toBaseAddress: TREASURY_CONTRACT,
      toMuxedId: invoiceId,
      derivedWAddress: encodeInvoiceAddress(TREASURY_CONTRACT, invoiceId),
      amount,
      isMuxed: true,
    });
  });

  it("parses base64 XDR RawEventResponse including u64::MAX muxed ID", () => {
    const topics = [
      nativeToScVal("transfer", { type: "symbol" }).toXDR("base64"),
      Address.fromString(BUYER_G).toScVal().toXDR("base64"),
      Address.fromString(TREASURY_CONTRACT).toScVal().toXDR("base64"),
    ];
    const valueXdr = buildCap84MapScVal(999_000_000n, U64_MAX).toXDR("base64");

    const parsed = parseSacTransferEvent({
      type: "contract",
      ledger: 6249300,
      txHash: "raw-base64-tx",
      contractId: XLM_SAC,
      topic: topics,
      value: valueXdr,
    });

    expect(parsed).toEqual({
      txHash: "raw-base64-tx",
      ledger: 6249300,
      assetContractId: XLM_SAC,
      from: BUYER_G,
      toBaseAddress: TREASURY_CONTRACT,
      toMuxedId: U64_MAX,
      derivedWAddress: encodeInvoiceAddress(TREASURY_CONTRACT, U64_MAX),
      amount: 999_000_000n,
      isMuxed: true,
    });
  });

  it("parses Soroban RPC JSON-formatted CAP-84 event payloads", () => {
    const parsed = parseSacTransferEvent({
      type: "contract",
      ledger: 6249310,
      txHash: "json-format-tx",
      contractId: XLM_SAC,
      topicJson: [
        { symbol: "transfer" },
        { address: BUYER_G },
        { address: TREASURY_CONTRACT },
      ],
      valueJson: {
        map: [
          { key: { symbol: "amount" }, val: { i128: "400000000" } },
          { key: { symbol: "to_muxed_id" }, val: { u64: "1002" } },
        ],
      },
    });

    expect(parsed).toEqual({
      txHash: "json-format-tx",
      ledger: 6249310,
      assetContractId: XLM_SAC,
      from: BUYER_G,
      toBaseAddress: TREASURY_CONTRACT,
      toMuxedId: 1002n,
      derivedWAddress: encodeInvoiceAddress(TREASURY_CONTRACT, 1002n),
      amount: 400_000_000n,
      isMuxed: true,
    });
  });

  it("parses legacy scalar i128 transfer events with toMuxedId=null and derivedWAddress=null", () => {
    const rawEvent = {
      type: "contract",
      ledger: 6249267,
      txHash: "legacy-scalar-tx",
      contractId: XLM_SAC,
      topic: [
        nativeToScVal("transfer", { type: "symbol" }),
        Address.fromString(BUYER_G).toScVal(),
        Address.fromString(TREASURY_CONTRACT).toScVal(),
      ],
      value: new ScInt(150_000_000n).toI128(),
    };

    const parsed = parseSacTransferEvent(rawEvent);
    expect(parsed).toEqual({
      txHash: "legacy-scalar-tx",
      ledger: 6249267,
      assetContractId: XLM_SAC,
      from: BUYER_G,
      toBaseAddress: TREASURY_CONTRACT,
      toMuxedId: null,
      derivedWAddress: null,
      amount: 150_000_000n,
      isMuxed: false,
    });
  });

  it("keeps derivedWAddress=null when CAP-67 muxed transfer targets a classic G... account", () => {
    const rawEvent = {
      type: "contract",
      ledger: 6249268,
      txHash: "muxed-g-tx",
      contractId: XLM_SAC,
      topic: [
        nativeToScVal("transfer", { type: "symbol" }),
        Address.fromString(BUYER_G).toScVal(),
        Address.fromString(OTHER_G).toScVal(),
      ],
      value: buildCap84MapScVal(50_000_000n, 888n),
    };

    const parsed = parseSacTransferEvent(rawEvent);
    expect(parsed).toEqual({
      txHash: "muxed-g-tx",
      ledger: 6249268,
      assetContractId: XLM_SAC,
      from: BUYER_G,
      toBaseAddress: OTHER_G,
      toMuxedId: 888n,
      derivedWAddress: null,
      amount: 50_000_000n,
      isMuxed: true,
    });
  });

  it("safely ignores non-transfer events and malformed inputs", () => {
    const mintEvent = {
      type: "contract",
      ledger: 6249270,
      txHash: "mint-tx",
      contractId: XLM_SAC,
      topic: [
        nativeToScVal("mint", { type: "symbol" }),
        Address.fromString(BUYER_G).toScVal(),
        Address.fromString(TREASURY_CONTRACT).toScVal(),
      ],
      value: new ScInt(100n).toI128(),
    };

    const systemEvent = {
      type: "system",
      ledger: 6249271,
      txHash: "sys-tx",
      contractId: XLM_SAC,
      topic: ["transfer", BUYER_G, TREASURY_CONTRACT],
      value: 100n,
    };

    const zeroAmountEvent = {
      type: "contract",
      ledger: 6249272,
      txHash: "zero-tx",
      contractId: XLM_SAC,
      topic: ["transfer", BUYER_G, TREASURY_CONTRACT],
      value: 0n,
    };

    const negativeAmountEvent = {
      type: "contract",
      ledger: 6249273,
      txHash: "neg-tx",
      contractId: XLM_SAC,
      topic: ["transfer", BUYER_G, TREASURY_CONTRACT],
      value: { amount: -10n, to_muxed_id: 1001n },
    };

    expect(parseSacTransferEvent(mintEvent)).toBeNull();
    expect(parseSacTransferEvent(systemEvent)).toBeNull();
    expect(parseSacTransferEvent(zeroAmountEvent)).toBeNull();
    expect(parseSacTransferEvent(negativeAmountEvent)).toBeNull();
    expect(parseSacTransferEvent(null)).toBeNull();
    expect(parseSacTransferEvent(undefined)).toBeNull();
    expect(parseSacTransferEvent({ topic: ["transfer"] })).toBeNull();
    expect(parseSacTransferEvent("garbage")).toBeNull();
  });
});
