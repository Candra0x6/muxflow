import { StrKey } from "@stellar/stellar-sdk";

/** Maximum unsigned 64-bit integer allowed as a CAP-84 muxed contract ID. */
export const U64_MAX = 18446744073709551615n;

/** SEP-23 StrKey version bytes for supported address kinds. */
export const STRKEY_VERSION_BYTES = {
  account: 0x30,        // G... (6 << 3)
  muxed_account: 0x60,  // M... (12 << 3)
  contract: 0x10,       // C... (2 << 3)
  muxed_contract: 0xb0, // W... (22 << 3, CAP-84)
} as const;

export type StellarAddressKind =
  | "account"        // G... (56 chars, version 0x30)
  | "muxed_account"  // M... (69 chars, version 0x60)
  | "contract"       // C... (56 chars, version 0x10)
  | "muxed_contract" // W... (69 chars, version 0xb0, CAP-84)
  | "invalid";

export interface DecodedMuxedContract {
  /** Full 69-character CAP-84 W... StrKey. */
  wAddress: string;
  /** Base 56-character C... contract StrKey. */
  contractId: string;
  /** Unsigned 64-bit muxed invoice ID (0n .. 2^64 - 1). */
  invoiceId: bigint;
  /** Raw 32-byte contract ID payload. */
  rawContractBytes: Uint8Array;
}

export interface ValidationReport {
  input: string;
  valid: boolean;
  kind: StellarAddressKind;
  /** Raw SEP-23 version byte when Base32 decoding succeeds (0xb0 for W, 0x10 for C, 0x60 for M, 0x30 for G). */
  versionByte?: number;
  checksumValid: boolean;
  error?: string;
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE32_LOOKUP: ReadonlyMap<string, number> = new Map(
  [...BASE32_ALPHABET].map((ch, idx) => [ch, idx]),
);

/**
 * Decodes an unpadded RFC 4648 Base32 string into raw bytes.
 * Returns null if the string contains invalid characters or invalid trailing bits.
 */
function decodeBase32Raw(input: string): Uint8Array | null {
  if (input.length === 0) {
    return null;
  }

  let bitBuffer = 0;
  let bitCount = 0;
  const out: number[] = [];

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === undefined) {
      return null;
    }
    const val = BASE32_LOOKUP.get(ch);
    if (val === undefined) {
      return null;
    }
    bitBuffer = (bitBuffer << 5) | val;
    bitCount += 5;
    if (bitCount >= 8) {
      bitCount -= 8;
      out.push((bitBuffer >>> bitCount) & 0xff);
    }
  }

  // Remaining unused bits in canonical Base32 must be zero.
  if (bitCount > 0) {
    const remainderMask = (1 << bitCount) - 1;
    if ((bitBuffer & remainderMask) !== 0) {
      return null;
    }
  }

  return new Uint8Array(out);
}

/**
 * Computes Stellar's little-endian CRC16-XModem checksum (polynomial 0x1021, init 0x0000).
 */
function crc16XModem(payload: Uint8Array): Uint8Array {
  let crc = 0x0000;
  for (let i = 0; i < payload.length; i += 1) {
    const byte = payload[i] ?? 0;
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return Uint8Array.of(crc & 0xff, (crc >>> 8) & 0xff);
}

function versionByteToKind(versionByte: number): StellarAddressKind {
  switch (versionByte) {
    case STRKEY_VERSION_BYTES.account:
      return "account";
    case STRKEY_VERSION_BYTES.muxed_account:
      return "muxed_account";
    case STRKEY_VERSION_BYTES.contract:
      return "contract";
    case STRKEY_VERSION_BYTES.muxed_contract:
      return "muxed_contract";
    default:
      return "invalid";
  }
}

function expectedLengthForKind(kind: Exclude<StellarAddressKind, "invalid">): number {
  switch (kind) {
    case "account":
    case "contract":
      return 56;
    case "muxed_account":
    case "muxed_contract":
      return 69;
  }
}

/**
 * Normalizes and validates a CAP-84 unsigned 64-bit invoice ID (0n <= id <= 2^64 - 1).
 */
export function normalizeInvoiceId(invoiceId: bigint | number | string): bigint {
  let parsed: bigint;

  if (typeof invoiceId === "bigint") {
    parsed = invoiceId;
  } else if (typeof invoiceId === "number") {
    if (!Number.isInteger(invoiceId) || !Number.isSafeInteger(invoiceId)) {
      throw new RangeError(
        `Invalid invoiceId number (${invoiceId}): must be a non-negative safe integer; pass bigint or decimal string for values > Number.MAX_SAFE_INTEGER`,
      );
    }
    if (invoiceId < 0) {
      throw new RangeError(`invoiceId must be >= 0, received ${invoiceId}`);
    }
    parsed = BigInt(invoiceId);
  } else if (typeof invoiceId === "string") {
    if (!/^\d+$/.test(invoiceId)) {
      throw new RangeError(
        `Invalid invoiceId string "${invoiceId}": must be an unsigned base-10 integer without sign or whitespace`,
      );
    }
    parsed = BigInt(invoiceId);
  } else {
    throw new TypeError("invoiceId must be a bigint, safe integer number, or unsigned decimal string");
  }

  if (parsed < 0n || parsed > U64_MAX) {
    throw new RangeError(
      `invoiceId out of uint64 bounds (0..${U64_MAX.toString()}): received ${parsed.toString()}`,
    );
  }

  return parsed;
}

/**
 * Classifies a valid Stellar StrKey address into account (G...), muxed_account (M...),
 * contract (C...), muxed_contract (W...), or "invalid".
 */
export function detectAddressKind(address: string): StellarAddressKind {
  if (typeof address !== "string" || address.length === 0) {
    return "invalid";
  }
  if (StrKey.isValidMuxedContract(address)) {
    return "muxed_contract";
  }
  if (StrKey.isValidContract(address)) {
    return "contract";
  }
  if (StrKey.isValidMed25519PublicKey(address)) {
    return "muxed_account";
  }
  if (StrKey.isValidEd25519PublicKey(address)) {
    return "account";
  }
  return "invalid";
}

/**
 * Performs a detailed SEP-23 StrKey inspection, reporting the parsed version byte
 * (`0xb0` for W, `0x10` for C, `0x60` for M, `0x30` for G) and CRC16-XModem checksum validity.
 */
export function validateStellarAddress(address: string): ValidationReport {
  if (typeof address !== "string" || address.length === 0) {
    return {
      input: typeof address === "string" ? address : "",
      valid: false,
      kind: "invalid",
      checksumValid: false,
      error: "Address must be a non-empty string",
    };
  }

  const raw = decodeBase32Raw(address);
  if (!raw || raw.length < 3) {
    return {
      input: address,
      valid: false,
      kind: "invalid",
      checksumValid: false,
      error: "Invalid Base32 StrKey encoding",
    };
  }

  const versionByte = raw[0];
  if (versionByte === undefined) {
    return {
      input: address,
      valid: false,
      kind: "invalid",
      checksumValid: false,
      error: "Missing StrKey version byte",
    };
  }

  const payload = raw.subarray(0, raw.length - 2);
  const providedChecksum = raw.subarray(raw.length - 2);
  const expectedChecksum = crc16XModem(payload);
  const checksumValid =
    providedChecksum[0] === expectedChecksum[0] &&
    providedChecksum[1] === expectedChecksum[1];

  const candidateKind = versionByteToKind(versionByte);
  if (candidateKind === "invalid") {
    return {
      input: address,
      valid: false,
      kind: "invalid",
      versionByte,
      checksumValid,
      error: `Unsupported StrKey version byte 0x${versionByte.toString(16).padStart(2, "0")}`,
    };
  }

  const expectedLen = expectedLengthForKind(candidateKind);
  if (address.length !== expectedLen) {
    return {
      input: address,
      valid: false,
      kind: "invalid",
      versionByte,
      checksumValid,
      error: `Invalid length for ${candidateKind}: expected ${expectedLen} chars, got ${address.length}`,
    };
  }

  if (!checksumValid) {
    return {
      input: address,
      valid: false,
      kind: "invalid",
      versionByte,
      checksumValid: false,
      error: "Invalid CRC16-XModem checksum",
    };
  }

  // Final authoritative check via @stellar/stellar-sdk StrKey
  const detected = detectAddressKind(address);
  if (detected !== candidateKind) {
    return {
      input: address,
      valid: false,
      kind: "invalid",
      versionByte,
      checksumValid: false,
      error: "StrKey canonical encoding check failed",
    };
  }

  return {
    input: address,
    valid: true,
    kind: detected,
    versionByte,
    checksumValid: true,
  };
}

/**
 * Encodes a base Soroban contract ID (`C...`) and an unsigned 64-bit invoice ID
 * (`0n .. 18446744073709551615n`) into a 69-character Protocol 30 CAP-84 `W...` StrKey.
 */
export function encodeInvoiceAddress(
  contractId: string,
  invoiceId: bigint | number | string,
): string {
  if (typeof contractId !== "string" || !StrKey.isValidContract(contractId)) {
    const kind = typeof contractId === "string" ? detectAddressKind(contractId) : "invalid";
    throw new TypeError(
      `encodeInvoiceAddress requires a valid C... contract address (received kind="${kind}")`,
    );
  }

  const normalizedId = normalizeInvoiceId(invoiceId);
  const rawContract = StrKey.decodeContract(contractId);
  if (rawContract.length !== 32) {
    throw new Error(`Expected 32-byte contract payload, got ${rawContract.length} bytes`);
  }

  // CAP-84 binary layout: [32-byte contract ID] || [8-byte big-endian uint64]
  const packed = new Uint8Array(40);
  packed.set(rawContract, 0);
  new DataView(packed.buffer).setBigUint64(32, normalizedId, false);

  return StrKey.encodeMuxedContract(packed);
}

/**
 * Decodes a Protocol 30 CAP-84 `W...` muxed contract address into its base `C...`
 * contract ID, `bigint` invoice ID, and raw 32-byte contract ID buffer.
 */
export function decodeInvoiceAddress(wAddress: string): DecodedMuxedContract {
  if (typeof wAddress !== "string" || !StrKey.isValidMuxedContract(wAddress)) {
    const report = validateStellarAddress(wAddress);
    throw new TypeError(
      `Invalid CAP-84 W... muxed contract address: ${report.error ?? `detected kind="${report.kind}"`}`,
    );
  }

  const raw = StrKey.decodeMuxedContract(wAddress);
  if (raw.length !== 40) {
    throw new Error(`Expected 40-byte muxed contract payload, got ${raw.length} bytes`);
  }

  const rawContractBytes = raw.slice(0, 32);
  const invoiceId = new DataView(
    raw.buffer,
    raw.byteOffset,
    raw.byteLength,
  ).getBigUint64(32, false);
  const contractId = StrKey.encodeContract(rawContractBytes);

  return {
    wAddress,
    contractId,
    invoiceId,
    rawContractBytes,
  };
}

/**
 * Returns true if and only if `address` is a valid 69-character CAP-84 `W...` StrKey.
 */
export function isValidWAddress(address: string): boolean {
  return typeof address === "string" && StrKey.isValidMuxedContract(address);
}

/**
 * Extracts the base 56-character `C...` contract ID from either a `W...` muxed contract
 * address or an existing `C...` contract address. Rejects `G...`, `M...`, and invalid strings.
 */
export function extractContractId(address: string): string {
  if (typeof address !== "string") {
    throw new TypeError("Contract address must be a string");
  }
  if (StrKey.isValidMuxedContract(address)) {
    return decodeInvoiceAddress(address).contractId;
  }
  if (StrKey.isValidContract(address)) {
    return address;
  }
  throw new TypeError(
    `Expected a valid C... or W... contract address (received kind="${detectAddressKind(address)}")`,
  );
}
