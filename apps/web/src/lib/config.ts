export type AssetKey = "XLM" | "USDC_BLEND" | "USDC_CIRCLE" | "EURC" | "USDT0";

export interface AssetConfig {
  key: AssetKey;
  symbol: string;
  name: string;
  decimals: number;
  issuer: string;
  sacContractId: string;
  yieldRoute: "blend_v2" | "mock_vault";
  badge: "LIVE BLEND V2" | "MOCK VAULT — TESTNET FALLBACK";
  poolAddress: string;
  estimatedApyPct: number;
  mainnetSacReference?: string;
}

export const TESTNET_CONFIG = {
  network: {
    name: "Stellar Testnet",
    protocolVersion: 30,
    protocolCodename: "Bell",
    networkPassphrase: "Test SDF Network ; September 2015",
    rpcUrl: "https://soroban-testnet.stellar.org",
    horizonUrl: "https://horizon-testnet.stellar.org",
    friendbotUrl: "https://friendbot.stellar.org",
    explorerBaseUrl: "https://stellar.expert/explorer/testnet",
  },
  contracts: {
    muxflowTreasuryId: "CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ",
    mockYieldVaultId: "CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW",
    blendPoolId: "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF",
    blendPoolFactoryV2Id: "CDV6RX4CGPCOKGTBFS52V3LMWQGZN3LCQTXF5RVPOOCG4XVMHXQ4NTF6",
    blendBackstopV2Id: "CBDVWXT433PRVTUNM56C3JREF3HIZHRBA64NB2C3B2UNCKIS65ZYCLZA",
  },
  accounts: {
    adminPublicKey: "GDET4M4I5JDX5LHACSGXCNGQHF4B7KB37GA72DXD2BUU2HT4NTQFPKMD",
    relayerPublicKey: "GCUTFNWTONKYGWVD43FYIKVPFGTFJ3IYRIQTB656XYGC57GDH2DIWH2Y",
    demoBuyerPublicKey: "GBFFEWMQD5OCX7BL3TBNZ5K25W5TCEAOVTJNEPPXOYZCTF2W6EP7FVS3",
  },
  verifiedTxHashes: {
    deployMockYieldVault: "faf968dd3b21452e102cc63f7287d6d0efafc29457d6624e91c65113eff110c5",
    deployMuxflowTreasury: "451880bb1724a830366cb98f2908925bc3a02549e99fe23cd3ce8115eb436a6e",
    deployTestnetUsdt0Sac: "82a4c8738a555cf4990b13121fab736ed706c4e2c0ec46754d2ba6fe34af9624",
    configureAssetRoutes: "de11b47d26f199261fab9fe4a83dae7d13c6443da5a7cf7f736c20a5809d1c76",
    blendSupplySmokeTest: "e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13",
    pathADirectTransfer: "6e94f92881874636dfe1101fb1a03548916fd6fd53a87e3a55a430d7a96629a6",
    pathAReconcileSweep: "21c75ed31bff6d0b40c003ef05f0e8f883d4dd5c56a44ea772a35312c574f012",
    pathBAtomicPayInvoice: "e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13",
    usdt0MockVaultPayInvoice: "1cb8106723a93bd9769ced236d5f5a3aaebe77606c80dd70eeba9f10195ceeb0",
    withdrawYieldBlendV2: "a60bc14956df98fee2468a84c8257409e4a579e945be9270e020da917c62a933",
  },
  merchant: {
    name: "Budi Specialty Coffee Export",
    location: "Central Java, Indonesia",
    tagline: "Single-Contract CAP-84 Treasury & Blend v2.1 Auto-Yield",
  },
} as const;

export const ASSETS: Record<AssetKey, AssetConfig> = {
  XLM: {
    key: "XLM",
    symbol: "XLM",
    name: "Stellar Lumens (Native)",
    decimals: 7,
    issuer: "native",
    sacContractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    yieldRoute: "blend_v2",
    badge: "LIVE BLEND V2",
    poolAddress: TESTNET_CONFIG.contracts.blendPoolId,
    estimatedApyPct: 5.2,
  },
  USDC_BLEND: {
    key: "USDC_BLEND",
    symbol: "USDC",
    name: "Blend Testnet USDC",
    decimals: 7,
    issuer: "GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56",
    sacContractId: "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU",
    yieldRoute: "blend_v2",
    badge: "LIVE BLEND V2",
    poolAddress: TESTNET_CONFIG.contracts.blendPoolId,
    estimatedApyPct: 6.4,
  },
  USDC_CIRCLE: {
    key: "USDC_CIRCLE",
    symbol: "USDC",
    name: "Circle Testnet USDC",
    decimals: 7,
    issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    sacContractId: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
    yieldRoute: "mock_vault",
    badge: "MOCK VAULT — TESTNET FALLBACK",
    poolAddress: TESTNET_CONFIG.contracts.mockYieldVaultId,
    estimatedApyPct: 4.8,
  },
  EURC: {
    key: "EURC",
    symbol: "EURC",
    name: "Circle Testnet EURC",
    decimals: 7,
    issuer: "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO",
    sacContractId: "CCUUDM434BMZMYWYDITHFXHDMIVTGGD6T2I5UKNX5BSLXLW7HVR4MCGZ",
    yieldRoute: "mock_vault",
    badge: "MOCK VAULT — TESTNET FALLBACK",
    poolAddress: TESTNET_CONFIG.contracts.mockYieldVaultId,
    estimatedApyPct: 4.8,
  },
  USDT0: {
    key: "USDT0",
    symbol: "USDT0",
    name: "Testnet Mock USDT0",
    decimals: 7,
    issuer: "GDOUCLEBDHLNSGZ7I4H2X24PYCP24XTCHRKULBJGCJU4AGCF3AQ34IBQ",
    sacContractId: "CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO",
    yieldRoute: "mock_vault",
    badge: "MOCK VAULT — TESTNET FALLBACK",
    poolAddress: TESTNET_CONFIG.contracts.mockYieldVaultId,
    estimatedApyPct: 4.8,
    mainnetSacReference: "CBSJZEIO5C7KC2SF3MKSNXXJSW5G3VTNBX4ATMKUI3B2MR4JKM4R26YF",
  },
};

export const ASSET_LIST: AssetConfig[] = [
  ASSETS.XLM,
  ASSETS.USDC_BLEND,
  ASSETS.USDC_CIRCLE,
  ASSETS.EURC,
  ASSETS.USDT0,
];

export function getAssetBySac(sacContractId: string): AssetConfig | undefined {
  return ASSET_LIST.find((a) => a.sacContractId === sacContractId);
}

export function txExplorerUrl(txHash: string): string {
  return `${TESTNET_CONFIG.network.explorerBaseUrl}/tx/${txHash}`;
}

export function contractExplorerUrl(contractId: string): string {
  return `${TESTNET_CONFIG.network.explorerBaseUrl}/contract/${contractId}`;
}

export function accountExplorerUrl(publicKey: string): string {
  return `${TESTNET_CONFIG.network.explorerBaseUrl}/account/${publicKey}`;
}

export function truncateAddress(addr: string, start = 6, end = 6): string {
  if (!addr || addr.length <= start + end + 3) return addr;
  return `${addr.slice(0, start)}…${addr.slice(-end)}`;
}

export function stroopsToDecimal(raw: string | bigint | number, decimals = 7, maxFrac = 2): string {
  const bi = typeof raw === "bigint" ? raw : BigInt(String(raw || "0"));
  const neg = bi < 0n;
  const abs = neg ? -bi : bi;
  const div = 10n ** BigInt(decimals);
  const whole = abs / div;
  const frac = (abs % div).toString().padStart(decimals, "0");
  const trimmedFrac = frac.slice(0, maxFrac);
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (maxFrac === 0) {
    return `${neg ? "-" : ""}${wholeFormatted}`;
  }
  return `${neg ? "-" : ""}${wholeFormatted}.${trimmedFrac}`;
}

export function stroopsToFixed7(raw: string | bigint | number, decimals = 7): string {
  const bi = typeof raw === "bigint" ? raw : BigInt(String(raw || "0"));
  const div = 10n ** BigInt(decimals);
  const whole = bi / div;
  const frac = (bi % div).toString().padStart(decimals, "0");
  return `${whole.toString()}.${frac}`;
}

export function decimalToStroops(amountStr: string, decimals = 7): bigint {
  const cleaned = amountStr.trim().replace(/,/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) {
    throw new RangeError(`Invalid amount "${amountStr}"`);
  }
  const [whole = "0", frac = ""] = cleaned.split(".");
  if (frac.length > decimals) {
    throw new RangeError(`Amount exceeds ${decimals} decimal places`);
  }
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, "0"));
}
