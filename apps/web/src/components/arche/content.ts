import { TESTNET_CONFIG, contractExplorerUrl } from "@/lib/config";

export const LINKS = {
  dashboard: "/dashboard",
  developers: "/developers",
  docs: "/developers/docs",
  pos: "/pos",
  balances: "/balances",
  invoices: "/invoices",
  wCompat: "/developers/w-compat",
  webhooks: "/developers/webhooks",
  treasuryExplorer: contractExplorerUrl(TESTNET_CONFIG.contracts.muxflowTreasuryId),
  blendExplorer: contractExplorerUrl(TESTNET_CONFIG.contracts.blendPoolId),
  mockVaultExplorer: contractExplorerUrl(TESTNET_CONFIG.contracts.mockYieldVaultId),
} as const;

export const NAV_LINKS = [
  { label: "Architecture", href: "#architecture" },
  { label: "How It Works", href: "#process" },
  { label: "Developers", href: LINKS.developers },
  { label: "API Docs", href: LINKS.docs },
  { label: "POS Demo", href: LINKS.pos },
] as const;

export const PRIMARY = { label: "Open Dashboard", hoverLabel: "Launch App", href: LINKS.dashboard } as const;
export const PRIMARY_SHORT = { label: "Open App", hoverLabel: "Dashboard", href: LINKS.dashboard } as const;
export const BUYER = { label: "Developer Portal", hoverLabel: "Read API Docs", href: LINKS.developers } as const;
export const BUYER_SHORT = { label: "Dev Portal", hoverLabel: "API Docs", href: LINKS.developers } as const;

export const HERO = {
  eyebrow: "PROTOCOL 30 BELL · CAP-84 MUXED CONTRACTS",
  title: "One contract. A million W-addresses.",
  body: "MuxFlow gives every merchant invoice and fintech customer a deterministic W... deposit address from a single Soroban contract at zero deploy rent—then automatically routes settled stablecoins into Blend v2.1 yield.",
  imageAlt: "Halftone architectural sculpture framing Stellar Protocol 30 muxed contract infrastructure.",
} as const;

export const CLIENTS = {
  eyebrow: "BUILT ON STELLAR PROTOCOL 30",
  title: "From one C... treasury contract to instant Blend v2.1 yield.",
  body: "Encode deterministic 69-character W... addresses off-chain with SEP-23 version byte 0xb0, reconcile SAC transfers via to_muxed_id, and stream signed HMAC-SHA256 webhooks to accounting ERPs.",
  logos: [
    { name: "Protocol 30 Bell" },
    { name: "CAP-84 (0xb0)" },
    { name: "Blend v2.1" },
    { name: "Circle EURC / USDC" },
    { name: "USDT0" },
    { name: "@muxflow/w-compat" },
  ],
} as const;

export const MANIFESTO = {
  eyebrow: "THE DEPOSIT RENT PROBLEM",
  title: "Before Protocol 30, giving every customer a smart-contract address meant deploying a contract per user—or chasing empty memos.",
  quote: "\"",
  body: "CAP-84 embeds a 64-bit invoice ID directly inside a W... StrKey. Zero contract deployments, zero ledger rent, and zero missing payment memos.",
  signature: "— MUXFLOW.",
} as const;

export const OPERATIONAL = {
  eyebrow: "TWO-SIDED ARCHITECTURE",
  title: "Developer infrastructure at the core. Merchant POS as the reference app.",
  body: "MuxFlow pairs a CAP-84 developer control plane (SDK, webhooks, live RPC indexer, interactive API docs) with a production coffee-export treasury and ESP32 counter terminal.",
  bullets: [
    "— 1 C... contract mints ∞ W... addresses.",
    "— Zero W... storage keys (CAP-84 compliant).",
    "— Instant Blend v2.1 auto-yield + ERP webhooks.",
  ],
} as const;

export const LOOP = {
  eyebrow: "SINGLE-CONTRACT TREASURY PIPELINE",
  title: "The settlement loop",
  body: "Every invoice flows from off-chain W... encoding through CAP-84 reconciliation straight into live Blend v2.1 collateral.",
  cards: [
    {
      title: "Mint W...",
      body: "Derive deterministic 69-char W... addresses via @muxflow/w-compat (SEP-23 0xb0 + u64 ID) in microseconds at 0 stroops rent.",
      src: "/ref-assets/5AfgoreYcZ3FeuirOmYM6tK4A.png",
      alt: "Halftone laurel wreath forming an architectural ring representing deterministic W... address minting.",
      revealDelay: 0.4,
    },
    {
      title: "Reconcile",
      body: "Dual-Path CAP-84 settlement: direct SAC transfer to W... reconciled via to_muxed_id or atomic pay_invoice in a single Soroban call.",
      src: "/ref-assets/FMBnew3JYdSNa05DhSP49gG51Yg.png",
      alt: "Halftone sculptural bust framed by a portal representing dual-path CAP-84 reconciliation.",
      revealDelay: 0,
    },
    {
      title: "Auto-Yield",
      body: "Settled XLM & Blend USDC route straight into live Blend v2.1 SupplyCollateral; EURC & USDT0 route to MockYieldVault on Testnet with transparent badging.",
      src: "/ref-assets/JADFdcxbz48BnZzsgn2XAqvvYoE.png",
      alt: "Halftone classical wing extending upward representing automated Blend v2.1 yield routing.",
      revealDelay: 0.4,
    },
  ],
} as const;

export const PROCESS = {
  eyebrow: "FROM ENCODE TO ERP LEDGER",
  title: "Three Phases",
  body: "Off-chain W... generation, Dual-Path CAP-84 settlement, and instant Blend v2.1 yield plus signed ERP webhooks.",
  phases: [
    {
      title: "Phase I — Single Contract",
      body: "Call encodeInvoiceAddress(contractId, invoiceId) off-chain at 0 stroops deploy rent. Store state strictly by u64 invoice ID—never by W... address.",
    },
    {
      title: "Phase II — Dual-Path CAP-84",
      body: "Accept direct W... SAC transfers swept by our to_muxed_id reconciler, OR settle atomically via pay_invoice in a single Soroban transaction.",
    },
    {
      title: "Phase III — Blend v2.1 Yield & ERP",
      body: "MuxFlowTreasury invokes Blend v2.1 submit(SupplyCollateral) automatically and dispatches HMAC-SHA256 webhooks to Jurnal, Xero, and QuickBooks.",
    },
  ],
} as const;

export const TEAM = {
  eyebrow: "BUILT FOR TWO SIDES OF COMMERCE",
  title: "Who builds on MuxFlow.",
  body: "Infrastructure primitives for Stellar fintech teams and wallet engineers, validated end-to-end by an Indonesian specialty coffee exporter.",
  members: [
    {
      name: "Fintech & Exchanges",
      role: "1 C… → ∞ W… API",
      src: "/ref-assets/yQf4bsdDIbC7M7WR70YSu65y0os.png",
      alt: "Editorial halftone portrait representing fintech and exchange treasury teams.",
    },
    {
      name: "Wallet & dApp Devs",
      role: "@muxflow/w-compat",
      src: "/ref-assets/pOKsB3QuZXFjT51gGkpeY6f6II.png",
      alt: "Editorial halftone portrait representing Stellar wallet and dApp engineers.",
    },
    {
      name: "Backend & ERP",
      role: "Zero-Indexer Webhooks",
      src: "/ref-assets/cmjlrrueqiipWw7B3nGrsSe6I64.png",
      alt: "Editorial halftone portrait representing backend and ERP accounting integrators.",
    },
    {
      name: "Budi Coffee Export",
      role: "Reference POS + ESP32",
      src: "/ref-assets/0w0qwEFKa288EqQq2SBotntUpbE.png",
      alt: "Editorial halftone sculpture representing Budi Specialty Coffee Export counter POS.",
    },
  ],
} as const;

export const FAQ = {
  eyebrow: "FREQUENTLY ASKED QUESTIONS",
  title: "Technical Precision",
  body: "What Stellar protocol engineers, fintech leads, and hackathon judges ask first about CAP-84, Blend v2.1, and our SDK.",
  items: [
    {
      question: "Why must contracts never use W... addresses as Soroban storage keys?",
      answer:
        "Under CAP-84, muxed contract addresses carry a transient 64-bit ID and are rejected as persistent storage keys (triggering the SC-10b host trap). MuxFlowTreasury keys every invoice record strictly by u64 invoice_id and never persists a W... Address.",
    },
    {
      question: "How does Dual-Path CAP-84 settlement work without SAC transfer callbacks?",
      answer:
        "Stellar SAC transfer() does not invoke a receiver hook on contracts. Path A detects direct W... transfers via Soroban getEvents (reading to_muxed_id) and calls reconcile_deposit; Path B lets dApps call pay_invoice(invoice_id, asset, amount) atomically in one transaction.",
    },
    {
      question: "What does @muxflow/w-compat provide for wallets and backends?",
      answer:
        "A zero-bloat TypeScript package implementing SEP-23 0xb0 W... StrKey encoding/decoding with CRC16-XModem verification, CAP-84 SAC transfer event parsing, live RPC protocol probes, and constant-time HMAC-SHA256 webhook verification.",
    },
    {
      question: "Why do XLM/Blend USDC show [LIVE BLEND V2] while EURC/USDT0 show [MOCK VAULT]?",
      answer:
        "We enforce radical Testnet transparency: Stellar Testnet's live Blend v2.1 pool lists XLM and Blend USDC reserves, so MuxFlow executes real SupplyCollateral/WithdrawCollateral calls for them. Circle EURC and USDT0 route to our on-chain MockYieldVault fallback on Testnet and carry an explicit [MOCK VAULT — TESTNET FALLBACK] badge everywhere.",
    },
    {
      question: "How can judges verify live Protocol 30 Testnet settlement in under 30 seconds?",
      answer:
        "Run `npx muxflow-demo` in any terminal—or click Open Dashboard and trigger a 1-click Live Testnet Demo Pay on /invoices or /pos. Every transaction settles on Stellar Testnet (CA5J...DKTZ) with clickable Stellar Expert proofs.",
    },
  ],
} as const;

export const CTA = {
  eyebrow: "LIVE ON STELLAR TESTNET · PROTOCOL 30 BELL",
  title: "Mint your first W... address.",
  body: `Single deployed treasury contract ${TESTNET_CONFIG.contracts.muxflowTreasuryId.slice(0, 6)}…${TESTNET_CONFIG.contracts.muxflowTreasuryId.slice(-6)} on Stellar Testnet. Inspect live Blend v2.1 collateral, fire signed ERP webhooks, or run the counter POS.`,
} as const;

export const FOOTER = {
  rights: `© 2026 MuxFlow · Stellar Testnet Protocol 30 · ${TESTNET_CONFIG.contracts.muxflowTreasuryId.slice(0, 4)}…${TESTNET_CONFIG.contracts.muxflowTreasuryId.slice(-4)}`,
  columns: [
    [
      { label: "Dashboard", href: LINKS.dashboard },
      { label: "Balances & Yield", href: LINKS.balances },
      { label: "Invoices (W…)", href: LINKS.invoices },
      { label: "POS Terminal", href: LINKS.pos },
    ],
    [
      { label: "Developer Portal", href: LINKS.developers },
      { label: "Interactive API Docs", href: LINKS.docs },
      { label: "W-Compat Lab", href: LINKS.wCompat },
      { label: "ERP Webhooks", href: LINKS.webhooks },
    ],
    [
      { label: "Treasury (CA5J…DKTZ)", href: LINKS.treasuryExplorer },
      { label: "Blend v2.1 Pool", href: LINKS.blendExplorer },
      { label: "MockYieldVault", href: LINKS.mockVaultExplorer },
    ],
  ],
} as const;

export const ASSETS = {
  navStrip: "/ref-assets/n4STjhWHOOxqhRFoDbwTho74OCM.png",
  heroDesktop: "/ref-assets/0w0qwEFKa288EqQq2SBotntUpbE.png",
  heroTablet: "/ref-assets/2kfLIBd1mfhRBldMqHLvDwR0tY.png",
  heroPhone: "/ref-assets/gxCnqw18lajATdEzbHQtI9Ud4c.png",
  clients: "/ref-assets/9ASpNibqqpwmGO6LIMll9Ti7fk.png",
  manifestoLeft: "/ref-assets/P1GhJhxUrWiZsU9jGn1L1ovees0.png",
  manifestoRight: "/ref-assets/zDuqYBwiwIZtairk3UsgSYAUydU.png",
  operational: "/ref-assets/FcaoF9uIayDlJXIXgnjb7h8GY.png",
  processFrame: "/ref-assets/jlmiucTNtCRDOX8ajUfLn3hFc3Y.png",
  teamDesktop: "/ref-assets/WxV8luyVh7VJvt9uqisq1SPpWU.png",
  teamPhone: "/ref-assets/DrNqF5Gz6NaTi0KD3YNY6GqSLg.png",
  cta: "/ref-assets/Gin5w9Fy7PmtsSiAcRhgvL7X3T4.png",
} as const;
