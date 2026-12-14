import { Networks } from "@stellar/stellar-sdk";

export interface DemoAssetConfig {
  key: "xlm" | "usdc" | "eurc" | "usdt0";
  symbol: string;
  name: string;
  decimals: number;
  issuer: string;
  sacContractId: string;
  yieldRoute: "blend_v2" | "mock_vault";
  blendReserveIndex?: number;
  badge: string;
}

/**
 * Baked-in Stellar Testnet defaults synced from `config/testnet.json`.
 * Enables zero-`.env` execution for remote judges running `npx muxflow-demo`.
 */
export const TESTNET_DEFAULTS = {
  networkName: "Stellar Testnet",
  protocolVersion: 30,
  networkPassphrase: Networks.TESTNET,
  rpcUrl: "https://soroban-testnet.stellar.org",
  horizonUrl: "https://horizon-testnet.stellar.org",
  friendbotUrl: "https://friendbot.stellar.org",
  explorerBaseUrl: "https://stellar.expert/explorer/testnet",
  muxflowTreasuryContractId: "CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ",
  mockYieldVaultContractId: "CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW",
  blendPoolId: "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF",
  adminPublicKey: "GDET4M4I5JDX5LHACSGXCNGQHF4B7KB37GA72DXD2BUU2HT4NTQFPKMD",
  relayerPublicKey: "GCUTFNWTONKYGWVD43FYIKVPFGTFJ3IYRIQTB656XYGC57GDH2DIWH2Y",
} as const;

export const DEMO_ASSETS: Readonly<Record<DemoAssetConfig["key"], DemoAssetConfig>> = {
  xlm: {
    key: "xlm",
    symbol: "XLM",
    name: "Stellar Lumens (Native)",
    decimals: 7,
    issuer: "native",
    sacContractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    yieldRoute: "blend_v2",
    blendReserveIndex: 0,
    badge: "LIVE BLEND V2",
  },
  usdc: {
    key: "usdc",
    symbol: "USDC",
    name: "Blend Testnet USDC",
    decimals: 7,
    issuer: "GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56",
    sacContractId: "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU",
    yieldRoute: "blend_v2",
    blendReserveIndex: 1,
    badge: "LIVE BLEND V2",
  },
  eurc: {
    key: "eurc",
    symbol: "EURC",
    name: "Circle Testnet EURC",
    decimals: 7,
    issuer: "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO",
    sacContractId: "CCUUDM434BMZMYWYDITHFXHDMIVTGGD6T2I5UKNX5BSLXLW7HVR4MCGZ",
    yieldRoute: "mock_vault",
    badge: "MOCK VAULT — TESTNET ASSET FALLBACK",
  },
  usdt0: {
    key: "usdt0",
    symbol: "USDT0",
    name: "Testnet Mock USDT0",
    decimals: 7,
    issuer: "GDOUCLEBDHLNSGZ7I4H2X24PYCP24XTCHRKULBJGCJU4AGCF3AQ34IBQ",
    sacContractId: "CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO",
    yieldRoute: "mock_vault",
    badge: "MOCK VAULT — TESTNET ASSET FALLBACK",
  },
} as const;

export function txExplorerUrl(txHash: string): string {
  return `${TESTNET_DEFAULTS.explorerBaseUrl}/tx/${txHash}`;
}

export function contractExplorerUrl(contractId: string): string {
  return `${TESTNET_DEFAULTS.explorerBaseUrl}/contract/${contractId}`;
}
