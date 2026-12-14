import { NextResponse } from "next/server";
import {
  encodeInvoiceAddress,
  isValidWAddress,
  probeRpcWCompat,
  probeSdkWCompat,
} from "@muxflow/w-compat";
import { TESTNET_CONFIG } from "@/lib/config";

export const dynamic = "force-dynamic";

const ALLOWED_SOROBAN_RPC_HOSTS = new Set<string>([
  "soroban-testnet.stellar.org",
  "mainnet.sorobanrpc.com",
  "rpc-futurenet.stellar.org",
  "rpc.lightsail.network",
  "soroban-rpc.mainnet.stellar.gateway.fm",
]);

function validateAllowedRpcUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      ok: false,
      error: "Disallowed or non-HTTPS RPC URL: malformed URL syntax.",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      error: "Disallowed or non-HTTPS RPC URL: only https:// endpoints are permitted.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: "Disallowed or non-HTTPS RPC URL: embedded credentials are not permitted.",
    };
  }

  if (parsed.port && parsed.port !== "443") {
    return {
      ok: false,
      error: "Disallowed or non-HTTPS RPC URL: custom ports are not permitted.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_SOROBAN_RPC_HOSTS.has(host)) {
    return {
      ok: false,
      error: `Disallowed or non-HTTPS RPC URL: host "${host}" is not in the public Stellar Soroban RPC allowlist.`,
    };
  }

  return { ok: true, url: parsed.toString() };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawRpcUrl = searchParams.get("rpcUrl") || TESTNET_CONFIG.network.rpcUrl;
    const checkedRpc = validateAllowedRpcUrl(rawRpcUrl);
    if (!checkedRpc.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: checkedRpc.error,
          allowedHosts: Array.from(ALLOWED_SOROBAN_RPC_HOSTS),
        },
        { status: 400 },
      );
    }

    const rawW = searchParams.get("wAddress");
    const sampleW =
      rawW || encodeInvoiceAddress(TESTNET_CONFIG.contracts.muxflowTreasuryId, 1001n);
    if (!isValidWAddress(sampleW)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid wAddress parameter: must be a valid 69-character CAP-84 W... StrKey.",
        },
        { status: 400 },
      );
    }

    const sdkResult = probeSdkWCompat();
    const rpcResult = await probeRpcWCompat(checkedRpc.url, sampleW, {
      networkPassphrase: TESTNET_CONFIG.network.networkPassphrase,
      timeoutMs: 10_000,
    });

    return NextResponse.json(
      {
        ok: true,
        probedAt: new Date().toISOString(),
        sampleWAddress: sampleW,
        rpcUrl: checkedRpc.url,
        sdk: sdkResult,
        rpc: rpcResult,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Compatibility probe failed" },
      { status: 500 },
    );
  }
}
