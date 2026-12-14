/**
 * MuxFlow Demo Seeder & Live Testnet State Inspector
 *
 * Queries the live deployed MuxFlowTreasury and Blend Testnet V2 pool from
 * `config/testnet.json` and emits 3 deterministic Budi Coffee Export CAP-84 (W...)
 * invoice + QR checkout payloads ready for the Web POS & ERP integrations.
 *
 * Usage: npx tsx scripts/seed-demo.ts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  encodeInvoiceAddress,
  formatTokenAmount,
  validateStellarAddress,
} from "../packages/w-compat/dist/index.js";
import {
  createRpcServer,
  readAssetStats,
  readBlendPositions,
  readTreasurySummary,
} from "../packages/muxflow-demo/dist/soroban.js";

interface TestnetAssetConfig {
  symbol: string;
  name: string;
  decimals: number;
  issuer: string;
  sacContractId: string;
  yieldRoute: string;
  badge: string;
}

interface TestnetConfig {
  network: {
    name: string;
    protocolVersion: number;
    networkPassphrase: string;
    rpcUrl: string;
    explorerBaseUrl: string;
  };
  blend: {
    poolId: string;
  };
  assets: Record<string, TestnetAssetConfig>;
  muxflowTreasuryContractId: string;
  mockYieldVaultContractId: string;
  adminPublicKey: string;
  relayerPublicKey: string;
}

async function main(): Promise<void> {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const configPath = path.resolve(scriptDir, "..", "config", "testnet.json");
  const cfg = JSON.parse(fs.readFileSync(configPath, "utf8")) as TestnetConfig;

  const server = createRpcServer(cfg.network.rpcUrl);
  const treasuryId = cfg.muxflowTreasuryContractId;

  console.log("=== MuxFlow Live Testnet State & Sample Invoice Seeder ===");
  console.log(`Network:         ${cfg.network.name} (Protocol ${cfg.network.protocolVersion})`);
  console.log(`Treasury (C...): ${treasuryId}`);
  console.log(`Blend V2 Pool:   ${cfg.blend.poolId}`);
  console.log(`MockYieldVault:  ${cfg.mockYieldVaultContractId}`);
  console.log("");

  const summary = await readTreasurySummary(server, treasuryId);
  console.log("On-Chain Treasury Summary:");
  console.log(`  Admin:          ${summary.admin}`);
  console.log(`  Relayer:        ${summary.relayer}`);
  console.log(`  Invoice Count:  ${summary.invoiceCount.toString()}`);
  console.log("");

  console.log("Configured Asset Yield Routes:");
  const inspectKeys = ["XLM", "USDC_BLEND", "EURC", "USDT0"] as const;
  for (const key of inspectKeys) {
    const asset = cfg.assets[key];
    if (!asset?.sacContractId) continue;
    const stats = await readAssetStats(server, treasuryId, asset.sacContractId);
    console.log(
      `  • ${key.padEnd(10)} (${asset.symbol.padEnd(5)}) | adapter=${stats.adapterKind.padEnd(9)} ` +
        `| deposited=${formatTokenAmount(stats.totalDeposited)} ` +
        `| unallocated=${formatTokenAmount(stats.unallocatedBalance)} ` +
        `| auto_supply=${String(stats.autoSupply)} | badge=${asset.badge}`,
    );
  }
  console.log("");

  const blendPositions = await readBlendPositions(server, cfg.blend.poolId, treasuryId);
  const xlmPosition =
    (blendPositions.supplyByReserve.get(0) ?? 0n) +
    (blendPositions.collateralByReserve.get(0) ?? 0n);
  const usdcPosition =
    (blendPositions.supplyByReserve.get(1) ?? 0n) +
    (blendPositions.collateralByReserve.get(1) ?? 0n);

  console.log("Live Blend Testnet V2 Supply + Collateral Positions (MuxFlowTreasury):");
  console.log(`  • Reserve 0 (XLM bTokens):  ${formatTokenAmount(xlmPosition)}`);
  console.log(`  • Reserve 1 (USDC bTokens): ${formatTokenAmount(usdcPosition)}`);
  console.log("");

  const sampleInvoices = [
    {
      invoiceId: 881001n,
      buyerName: "Rotterdam Specialty Roasters B.V.",
      reference: "PO-881 — Java Arabica Washed 18MT",
      assetKey: "XLM",
      amountRaw: 250_000_000n,
    },
    {
      invoiceId: 882002n,
      buyerName: "Hamburg Hanseatic Coffee GmbH",
      reference: "PO-882 — Central Java Honey Process 12MT",
      assetKey: "USDC_BLEND",
      amountRaw: 400_000_000n,
    },
    {
      invoiceId: 883003n,
      buyerName: "Zurich Alpine Roastery AG",
      reference: "PO-883 — Dieng Highland Micro-Lot 6MT",
      assetKey: "EURC",
      amountRaw: 350_000_000n,
    },
  ].map((item) => {
    const asset = cfg.assets[item.assetKey]!;
    const wAddress = encodeInvoiceAddress(treasuryId, item.invoiceId);
    const report = validateStellarAddress(wAddress);
    const amountFormatted = formatTokenAmount(item.amountRaw, asset.decimals);
    const stellarSep7Uri =
      `web+stellar:pay?destination=${wAddress}` +
      `&amount=${amountFormatted}` +
      (asset.issuer === "native"
        ? ""
        : `&asset_code=${encodeURIComponent(asset.symbol)}&asset_issuer=${asset.issuer}`) +
      `&msg=${encodeURIComponent(`MuxFlow INV #${item.invoiceId} (${item.reference})`)}`;

    return {
      invoiceId: item.invoiceId.toString(),
      buyerName: item.buyerName,
      reference: item.reference,
      assetCode: asset.symbol,
      assetContractId: asset.sacContractId,
      amountRaw: item.amountRaw.toString(),
      amountFormatted,
      wAddress,
      strkeyVersionByte: report.versionByte ? `0x${report.versionByte.toString(16)}` : null,
      checksumValid: report.checksumValid,
      yieldBadge: asset.badge,
      stellarSep7Uri,
    };
  });

  console.log("Generated 3 Sample CAP-84 W... Invoice & QR Payloads:");
  console.log(JSON.stringify(sampleInvoices, null, 2));
}

main().catch((err) => {
  console.error("[seed-demo] Error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
