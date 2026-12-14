import { StrKey, scValToNative, xdr } from "@stellar/stellar-sdk";
import { encodeInvoiceAddress, normalizeInvoiceId } from "./strkey.js";

export interface ParsedSacTransferEvent {
  txHash: string;
  ledger: number;
  assetContractId: string;
  from: string;
  /** Base `C...` or `G...` destination address from SAC event topics (never `W...` or `M...`). */
  toBaseAddress: string;
  /** Unsigned 64-bit muxed ID extracted from CAP-67/CAP-84 `data.map["to_muxed_id"]`, or `null` for plain transfers. */
  toMuxedId: bigint | null;
  /** Reconstructed `W...` StrKey when `toBaseAddress` is a `C...` contract and `toMuxedId !== null`. */
  derivedWAddress: string | null;
  /** Transfer amount in smallest units (stroops / 7 decimals). */
  amount: bigint;
  /** True when the event carries a muxed destination ID (`toMuxedId !== null`). */
  isMuxed: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isScValInstance(value: unknown): value is xdr.ScVal {
  if (value instanceof xdr.ScVal) {
    return true;
  }
  return (
    isRecord(value) &&
    typeof value["switch"] === "function" &&
    typeof value["toXDR"] === "function"
  );
}

/**
 * Decodes Soroban RPC JSON-formatted ScVal (`xdrFormat: "json"`) into a plain JS value.
 */
function decodeJsonScVal(val: unknown): unknown {
  if (!isRecord(val)) {
    return val;
  }

  if (typeof val["symbol"] === "string") {
    return val["symbol"];
  }
  if (typeof val["string"] === "string") {
    return val["string"];
  }
  if (typeof val["address"] === "string") {
    return val["address"];
  }
  if (typeof val["i128"] === "string" || typeof val["i128"] === "number" || typeof val["i128"] === "bigint") {
    return BigInt(val["i128"]);
  }
  if (typeof val["u64"] === "string" || typeof val["u64"] === "number" || typeof val["u64"] === "bigint") {
    return BigInt(val["u64"]);
  }
  if (typeof val["i64"] === "string" || typeof val["i64"] === "number" || typeof val["i64"] === "bigint") {
    return BigInt(val["i64"]);
  }
  if (typeof val["u128"] === "string" || typeof val["u128"] === "number" || typeof val["u128"] === "bigint") {
    return BigInt(val["u128"]);
  }

  if (Array.isArray(val["map"])) {
    const out: Record<string, unknown> = {};
    for (const entry of val["map"]) {
      if (isRecord(entry) && "key" in entry && "val" in entry) {
        const key = decodeJsonScVal(entry["key"]);
        const value = decodeJsonScVal(entry["val"]);
        if (typeof key === "string") {
          out[key] = value;
        }
      }
    }
    return out;
  }

  return val;
}

/**
 * Decodes an `xdr.ScVal`, base64 XDR string, Soroban RPC JSON ScVal, or already-native value.
 */
function decodeScValLike(raw: unknown): unknown {
  if (isScValInstance(raw)) {
    return scValToNative(raw);
  }

  if (typeof raw === "string") {
    // Plain known symbols or Stellar StrKeys should not be mistaken for base64 XDR.
    if (
      raw === "transfer" ||
      StrKey.isValidEd25519PublicKey(raw) ||
      StrKey.isValidContract(raw) ||
      StrKey.isValidMed25519PublicKey(raw) ||
      StrKey.isValidMuxedContract(raw)
    ) {
      return raw;
    }

    // Attempt base64 XDR ScVal decode (RawEventResponse format).
    try {
      const scv = xdr.ScVal.fromXDR(raw, "base64");
      return scValToNative(scv);
    } catch {
      return raw;
    }
  }

  return decodeJsonScVal(raw);
}

function parseSignedBigInt(value: unknown): bigint | null {
  if (typeof value === "bigint") {
    return value;
  }
  if (typeof value === "number" && Number.isInteger(value) && Number.isSafeInteger(value)) {
    return BigInt(value);
  }
  if (typeof value === "string" && /^-?\d+$/.test(value)) {
    return BigInt(value);
  }
  return null;
}

function parseOptionalU64(value: unknown): bigint | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "bigint" || typeof value === "number" || typeof value === "string") {
    try {
      return normalizeInvoiceId(value);
    } catch {
      return null;
    }
  }
  return null;
}

function extractAssetContractId(rawContractId: unknown): string {
  if (typeof rawContractId === "string") {
    return rawContractId;
  }
  if (isRecord(rawContractId) && typeof rawContractId["contractId"] === "function") {
    const id = (rawContractId["contractId"] as () => unknown)();
    if (typeof id === "string") {
      return id;
    }
  }
  return "";
}

function isValidBaseAddress(addr: unknown): addr is string {
  return (
    typeof addr === "string" &&
    (StrKey.isValidContract(addr) || StrKey.isValidEd25519PublicKey(addr))
  );
}

/**
 * Parses a Soroban RPC SAC `transfer` event (supporting `rpc.Api.EventResponse`,
 * `rpc.Api.RawEventResponse`, `rpc.Api.RawQueryEventResponse`, `humanizeEvents` output,
 * or pre-decoded objects).
 *
 * Handles both:
 * - Legacy plain `i128` transfer events (`toMuxedId: null`, `derivedWAddress: null`)
 * - Protocol 23+/30 CAP-67/CAP-84 muxed transfer events whose data is
 *   `Map { amount: i128, to_muxed_id: u64 }`, automatically reconstructing `derivedWAddress`
 *   whenever `toBaseAddress` is a `C...` contract address.
 *
 * Returns `null` for non-transfer events or malformed inputs.
 */
export function parseSacTransferEvent(rawEvent: unknown): ParsedSacTransferEvent | null {
  if (!isRecord(rawEvent)) {
    return null;
  }

  // Ignore explicitly non-contract events (e.g. "system" or "diagnostic").
  if (typeof rawEvent["type"] === "string" && rawEvent["type"] !== "contract") {
    return null;
  }

  const rawTopics =
    rawEvent["topic"] ?? rawEvent["topics"] ?? rawEvent["topicJson"];
  if (!Array.isArray(rawTopics) || rawTopics.length < 3) {
    return null;
  }

  const decodedTopic0 = decodeScValLike(rawTopics[0]);
  if (decodedTopic0 !== "transfer") {
    return null;
  }

  const from = decodeScValLike(rawTopics[1]);
  const toBaseAddress = decodeScValLike(rawTopics[2]);
  if (!isValidBaseAddress(from) || !isValidBaseAddress(toBaseAddress)) {
    return null;
  }

  const rawValue =
    rawEvent["value"] !== undefined
      ? rawEvent["value"]
      : rawEvent["data"] !== undefined
        ? rawEvent["data"]
        : rawEvent["valueJson"];
  if (rawValue === undefined || rawValue === null) {
    return null;
  }

  const decodedValue = decodeScValLike(rawValue);

  let amount: bigint | null = null;
  let toMuxedId: bigint | null = null;

  if (isRecord(decodedValue)) {
    // CAP-67 / CAP-84 map form: { amount: i128, to_muxed_id?: u64 }
    amount = parseSignedBigInt(decodedValue["amount"]);
    if ("to_muxed_id" in decodedValue && decodedValue["to_muxed_id"] !== undefined && decodedValue["to_muxed_id"] !== null) {
      toMuxedId = parseOptionalU64(decodedValue["to_muxed_id"]);
      if (toMuxedId === null) {
        return null;
      }
    }
  } else {
    // Legacy scalar i128 form
    amount = parseSignedBigInt(decodedValue);
  }

  if (amount === null || amount <= 0n) {
    return null;
  }

  const isMuxed = toMuxedId !== null;
  const derivedWAddress =
    isMuxed && toMuxedId !== null && StrKey.isValidContract(toBaseAddress)
      ? encodeInvoiceAddress(toBaseAddress, toMuxedId)
      : null;

  const assetContractId = extractAssetContractId(rawEvent["contractId"]);
  const txHash = typeof rawEvent["txHash"] === "string" ? rawEvent["txHash"] : "";
  const ledger =
    typeof rawEvent["ledger"] === "number" && Number.isFinite(rawEvent["ledger"])
      ? rawEvent["ledger"]
      : 0;

  return {
    txHash,
    ledger,
    assetContractId,
    from,
    toBaseAddress,
    toMuxedId,
    derivedWAddress,
    amount,
    isMuxed,
  };
}
