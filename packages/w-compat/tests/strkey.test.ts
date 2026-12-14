import {
  Keypair,
  MuxedAccount,
  StrKey,
  encodeMuxedContractAddress,
  extractBaseAddress,
} from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import {
  STRKEY_VERSION_BYTES,
  U64_MAX,
  decodeInvoiceAddress,
  detectAddressKind,
  encodeInvoiceAddress,
  extractContractId,
  isValidWAddress,
  validateStellarAddress,
} from "../src/strkey.js";

const SAMPLE_CONTRACT = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const SAMPLE_ACCOUNT = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(7)).publicKey();
const SAMPLE_MUXED_ACCOUNT = new MuxedAccount(
  { accountId: () => SAMPLE_ACCOUNT, sequenceNumber: () => "0", incrementSequenceNumber: () => {} },
  "4242",
).accountId();

function corruptLastChar(strkey: string): string {
  const last = strkey[strkey.length - 1];
  const replacement = last === "A" ? "B" : "A";
  return `${strkey.slice(0, -1)}${replacement}`;
}

describe("strkey (CAP-84 W... Muxed Contract StrKey)", () => {
  it("round-trips boundary u64 invoice IDs (0n, 1n, 999999999n, u64::MAX)", () => {
    const cases: bigint[] = [0n, 1n, 1001n, 999999999n, U64_MAX];

    for (const invoiceId of cases) {
      const wAddress = encodeInvoiceAddress(SAMPLE_CONTRACT, invoiceId);

      // Must match official @stellar/stellar-sdk@17.5.0 encoder byte-for-byte
      expect(wAddress).toBe(encodeMuxedContractAddress(SAMPLE_CONTRACT, invoiceId.toString()));
      expect(wAddress).toHaveLength(69);
      expect(wAddress.startsWith("W")).toBe(true);
      expect(isValidWAddress(wAddress)).toBe(true);
      expect(detectAddressKind(wAddress)).toBe("muxed_contract");

      const decoded = decodeInvoiceAddress(wAddress);
      expect(decoded.wAddress).toBe(wAddress);
      expect(decoded.contractId).toBe(SAMPLE_CONTRACT);
      expect(decoded.invoiceId).toBe(invoiceId);
      expect(decoded.rawContractBytes).toEqual(StrKey.decodeContract(SAMPLE_CONTRACT));
      expect(extractContractId(wAddress)).toBe(SAMPLE_CONTRACT);
      expect(extractBaseAddress(wAddress)).toBe(SAMPLE_CONTRACT);
    }
  });

  it("accepts safe integer numbers and unsigned decimal strings", () => {
    const fromNum = encodeInvoiceAddress(SAMPLE_CONTRACT, 1042);
    const fromStr = encodeInvoiceAddress(SAMPLE_CONTRACT, "1042");
    const fromBig = encodeInvoiceAddress(SAMPLE_CONTRACT, 1042n);
    expect(fromNum).toBe(fromBig);
    expect(fromStr).toBe(fromBig);

    const maxFromStr = encodeInvoiceAddress(SAMPLE_CONTRACT, "18446744073709551615");
    expect(decodeInvoiceAddress(maxFromStr).invoiceId).toBe(U64_MAX);
  });

  it("rejects negative, overflow, float, and non-numeric invoice IDs", () => {
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, -1n)).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, U64_MAX + 1n)).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, -5)).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, 12.5)).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, Number.NaN)).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, Number.MAX_SAFE_INTEGER + 1)).toThrow(
      RangeError,
    );
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, "-1")).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, "18446744073709551616")).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, " 1001 ")).toThrow(RangeError);
    expect(() => encodeInvoiceAddress(SAMPLE_CONTRACT, "0x10")).toThrow(RangeError);
  });

  it("classifies W..., C..., M..., and G... with exact SEP-23 version bytes", () => {
    const wAddress = encodeInvoiceAddress(SAMPLE_CONTRACT, 777n);

    const wReport = validateStellarAddress(wAddress);
    expect(wReport).toMatchObject({
      valid: true,
      kind: "muxed_contract",
      versionByte: STRKEY_VERSION_BYTES.muxed_contract, // 0xb0
      checksumValid: true,
    });
    expect(wReport.versionByte).toBe(0xb0);

    const cReport = validateStellarAddress(SAMPLE_CONTRACT);
    expect(cReport).toMatchObject({
      valid: true,
      kind: "contract",
      versionByte: STRKEY_VERSION_BYTES.contract, // 0x10
      checksumValid: true,
    });

    const mReport = validateStellarAddress(SAMPLE_MUXED_ACCOUNT);
    expect(mReport).toMatchObject({
      valid: true,
      kind: "muxed_account",
      versionByte: STRKEY_VERSION_BYTES.muxed_account, // 0x60
      checksumValid: true,
    });

    const gReport = validateStellarAddress(SAMPLE_ACCOUNT);
    expect(gReport).toMatchObject({
      valid: true,
      kind: "account",
      versionByte: STRKEY_VERSION_BYTES.account, // 0x30
      checksumValid: true,
    });

    expect(detectAddressKind(wAddress)).toBe("muxed_contract");
    expect(detectAddressKind(SAMPLE_CONTRACT)).toBe("contract");
    expect(detectAddressKind(SAMPLE_MUXED_ACCOUNT)).toBe("muxed_account");
    expect(detectAddressKind(SAMPLE_ACCOUNT)).toBe("account");
    expect(detectAddressKind("not-a-stellar-address")).toBe("invalid");
  });

  it("detects corrupted CRC16-XModem checksums and preserves versionByte diagnostics", () => {
    const validW = encodeInvoiceAddress(SAMPLE_CONTRACT, 2026n);
    const corruptedW = corruptLastChar(validW);

    expect(isValidWAddress(corruptedW)).toBe(false);
    expect(detectAddressKind(corruptedW)).toBe("invalid");

    const report = validateStellarAddress(corruptedW);
    expect(report.valid).toBe(false);
    expect(report.kind).toBe("invalid");
    expect(report.versionByte).toBe(0xb0);
    expect(report.checksumValid).toBe(false);
    expect(report.error).toMatch(/checksum|encoding/i);

    expect(() => decodeInvoiceAddress(corruptedW)).toThrow(TypeError);
  });

  it("rejects non-C... base addresses in encodeInvoiceAddress and extractContractId", () => {
    const validW = encodeInvoiceAddress(SAMPLE_CONTRACT, 55n);

    expect(() => encodeInvoiceAddress(SAMPLE_ACCOUNT, 1n)).toThrow(TypeError);
    expect(() => encodeInvoiceAddress(SAMPLE_MUXED_ACCOUNT, 1n)).toThrow(TypeError);
    expect(() => encodeInvoiceAddress(validW, 1n)).toThrow(TypeError);
    expect(() => encodeInvoiceAddress("INVALID", 1n)).toThrow(TypeError);

    expect(extractContractId(SAMPLE_CONTRACT)).toBe(SAMPLE_CONTRACT);
    expect(extractContractId(validW)).toBe(SAMPLE_CONTRACT);
    expect(() => extractContractId(SAMPLE_ACCOUNT)).toThrow(TypeError);
    expect(() => extractContractId(SAMPLE_MUXED_ACCOUNT)).toThrow(TypeError);
  });
});
