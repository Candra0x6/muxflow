#!/usr/bin/env bash
set -euo pipefail

# Ensure stellar-cli 30.0.1 (~/.local/bin) and rustup wasm32v1-none (~/.cargo/bin) are first in PATH
export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

NETWORK="testnet"
CONFIG_FILE="$REPO_ROOT/config/testnet.json"

# Verified Stellar Testnet SACs & Blend Testnet V2 Pool
XLM_SAC="CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC"
USDC_BLEND_SAC="CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU"
USDC_CIRCLE_SAC="CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"
EURC_CIRCLE_SAC="CCUUDM434BMZMYWYDITHFXHDMIVTGGD6T2I5UKNX5BSLXLW7HVR4MCGZ"
BLEND_V2_POOL="CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF"

echo "================================================================"
echo " MuxFlow — Stellar Protocol 30 (CAP-84) Testnet Deployment"
echo "================================================================"
echo "stellar-cli: $(stellar --version | head -n1)"

# Pure-Node SEP-23 / CAP-84 W... (0xb0) StrKey encoder (zero external deps)
encode_w_address() {
  local contract_id="$1"
  local invoice_id="$2"
  node - "$contract_id" "$invoice_id" <<'NODE'
const [contractId, invoiceIdStr] = process.argv.slice(2);
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(str) {
  let bits = 0, value = 0;
  const out = [];
  for (const ch of str.toUpperCase()) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("Invalid base32 char: " + ch);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  return Buffer.from(out);
}

function base32Encode(buf) {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET[(value >>> bits) & 31];
    }
  }
  if (bits > 0) {
    out += ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function crc16Xmodem(buf) {
  let crc = 0x0000;
  for (const b of buf) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

const rawC = base32Decode(contractId);
if (rawC.length !== 35 || rawC[0] !== 0x10) {
  throw new Error("Expected C... contract StrKey");
}
const contractBytes = rawC.subarray(1, 33);
const idBuf = Buffer.alloc(8);
idBuf.writeBigUInt64BE(BigInt(invoiceIdStr));
const payload = Buffer.concat([Buffer.from([0xb0]), contractBytes, idBuf]);
const crc = crc16Xmodem(payload);
const checksum = Buffer.from([crc & 0xff, (crc >>> 8) & 0xff]);
process.stdout.write(base32Encode(Buffer.concat([payload, checksum])));
NODE
}

extract_tx_hash() {
  grep -Eo '[0-9a-f]{64}' | head -n 1 || true
}

ensure_identity() {
  local name="$1"
  if ! stellar keys address "$name" >/dev/null 2>&1; then
    echo "  + Creating & funding Testnet identity: $name"
    stellar keys generate "$name" --network "$NETWORK" --fund >/dev/null
  else
    echo "  = Reusing existing Testnet identity: $name"
    # Ensure funded on Testnet (no-op if already funded)
    stellar keys fund "$name" --network "$NETWORK" >/dev/null 2>&1 || true
  fi
}

echo ""
echo "[1/7] Ensuring Testnet named identities (no secrets written to repo)..."
ensure_identity "muxflow-admin"
ensure_identity "muxflow-relayer"
ensure_identity "muxflow-usdt0-issuer"
ensure_identity "muxflow-demo-buyer"

ADMIN_PK="$(stellar keys address muxflow-admin)"
RELAYER_PK="$(stellar keys address muxflow-relayer)"
USDT0_ISSUER_PK="$(stellar keys address muxflow-usdt0-issuer)"
BUYER_PK="$(stellar keys address muxflow-demo-buyer)"

echo "  ADMIN:        $ADMIN_PK"
echo "  RELAYER:      $RELAYER_PK"
echo "  USDT0_ISSUER: $USDT0_ISSUER_PK"
echo "  DEMO_BUYER:   $BUYER_PK"

echo ""
echo "[2/7] Building optimized Soroban WASM contracts..."
CARGO_BUILD_JOBS=4 stellar contract build

MOCK_VAULT_WASM="$REPO_ROOT/target/wasm32v1-none/release/mock_yield_vault.wasm"
TREASURY_WASM="$REPO_ROOT/target/wasm32v1-none/release/muxflow_treasury.wasm"
echo "  mock_yield_vault.wasm: $(stat -c '%s' "$MOCK_VAULT_WASM") bytes"
echo "  muxflow_treasury.wasm: $(stat -c '%s' "$TREASURY_WASM") bytes"

echo ""
echo "[3/7] Deploying Testnet Mock USDT0 classic asset SAC & funding demo balances..."
USDT0_ASSET="USDT0:${USDT0_ISSUER_PK}"
USDT0_DEPLOY_LOG="$(mktemp)"
if stellar contract asset deploy \
  --asset "$USDT0_ASSET" \
  --source muxflow-usdt0-issuer \
  --network "$NETWORK" >"$USDT0_DEPLOY_LOG" 2>&1; then
  USDT0_SAC="$(grep -Eo 'C[A-Z2-7]{55}' "$USDT0_DEPLOY_LOG" | tail -n 1)"
  TX_DEPLOY_USDT0="$(extract_tx_hash < "$USDT0_DEPLOY_LOG")"
  echo "  Deployed USDT0 SAC: $USDT0_SAC (tx: $TX_DEPLOY_USDT0)"
else
  # Already deployed on Testnet — compute its deterministic SAC ID
  USDT0_SAC="$(stellar contract id asset --asset "$USDT0_ASSET" --network "$NETWORK")"
  TX_DEPLOY_USDT0="already-deployed"
  echo "  Reusing existing USDT0 SAC: $USDT0_SAC"
fi
rm -f "$USDT0_DEPLOY_LOG"

# Establish trustlines for admin & demo buyer (idempotent)
stellar tx new change-trust --source muxflow-admin --network "$NETWORK" --line "$USDT0_ASSET" >/dev/null 2>&1 || true
stellar tx new change-trust --source muxflow-demo-buyer --network "$NETWORK" --line "$USDT0_ASSET" >/dev/null 2>&1 || true

# Mint Testnet USDT0 to demo buyer (500 USDT0) and admin (200 USDT0 for yield buffer)
stellar contract invoke \
  --id "$USDT0_SAC" \
  --source muxflow-usdt0-issuer \
  --network "$NETWORK" \
  -- mint --to "$BUYER_PK" --amount 5000000000 >/dev/null
stellar contract invoke \
  --id "$USDT0_SAC" \
  --source muxflow-usdt0-issuer \
  --network "$NETWORK" \
  -- mint --to "$ADMIN_PK" --amount 2000000000 >/dev/null
echo "  Minted Testnet USDT0 to demo buyer & admin."

echo ""
echo "[4/7] Deploying MockYieldVault (apy_bps = 480) & MuxFlowTreasury..."
VAULT_LOG="$(mktemp)"
stellar contract deploy \
  --wasm "$MOCK_VAULT_WASM" \
  --source muxflow-admin \
  --network "$NETWORK" \
  -- --admin "$ADMIN_PK" --apy_bps 480 >"$VAULT_LOG" 2>&1
MOCK_VAULT_ID="$(grep -Eo 'C[A-Z2-7]{55}' "$VAULT_LOG" | tail -n 1)"
TX_DEPLOY_VAULT="$(extract_tx_hash < "$VAULT_LOG")"
rm -f "$VAULT_LOG"
echo "  MockYieldVault:  $MOCK_VAULT_ID (tx: $TX_DEPLOY_VAULT)"

# Pre-fund MockYieldVault USDT0 yield buffer (50 USDT0) so withdrawals pay real on-chain yield
stellar contract invoke \
  --id "$MOCK_VAULT_ID" \
  --source muxflow-admin \
  --network "$NETWORK" \
  -- fund_yield_buffer --from "$ADMIN_PK" --asset "$USDT0_SAC" --amount 500000000 >/dev/null
echo "  Funded MockYieldVault USDT0 yield buffer: 50 USDT0"

TREASURY_LOG="$(mktemp)"
stellar contract deploy \
  --wasm "$TREASURY_WASM" \
  --source muxflow-admin \
  --network "$NETWORK" \
  -- --admin "$ADMIN_PK" --relayer "$RELAYER_PK" >"$TREASURY_LOG" 2>&1
TREASURY_ID="$(grep -Eo 'C[A-Z2-7]{55}' "$TREASURY_LOG" | tail -n 1)"
TX_DEPLOY_TREASURY="$(extract_tx_hash < "$TREASURY_LOG")"
rm -f "$TREASURY_LOG"
echo "  MuxFlowTreasury: $TREASURY_ID (tx: $TX_DEPLOY_TREASURY)"

echo ""
echo "[5/7] Configuring all 5 asset yield routes on MuxFlowTreasury..."
configure_route() {
  local label="$1"
  local asset_sac="$2"
  local kind_num="$3"
  local pool_id="$4"
  local logf
  logf="$(mktemp)"
  stellar contract invoke \
    --id "$TREASURY_ID" \
    --source muxflow-admin \
    --network "$NETWORK" \
    -- set_asset_route \
      --asset "$asset_sac" \
      --route "{\"adapter_kind\":${kind_num},\"auto_supply\":true,\"pool_address\":\"${pool_id}\"}" >"$logf" 2>&1
  local txh
  txh="$(extract_tx_hash < "$logf")"
  rm -f "$logf"
  echo "  ✓ $label -> kind=$kind_num pool=$pool_id (tx: $txh)"
  LAST_ROUTE_TX="$txh"
}

LAST_ROUTE_TX=""
configure_route "XLM (Native)" "$XLM_SAC" 1 "$BLEND_V2_POOL"
TX_CONFIGURE_ROUTES="$LAST_ROUTE_TX"
configure_route "USDC (Blend Testnet)" "$USDC_BLEND_SAC" 1 "$BLEND_V2_POOL"
configure_route "USDC (Circle Testnet)" "$USDC_CIRCLE_SAC" 2 "$MOCK_VAULT_ID"
configure_route "EURC (Circle Testnet)" "$EURC_CIRCLE_SAC" 2 "$MOCK_VAULT_ID"
configure_route "USDT0 (Testnet Mock)" "$USDT0_SAC" 2 "$MOCK_VAULT_ID"

echo ""
echo "[6/7] Executing LIVE Protocol 30 CAP-84 Testnet verification transactions..."

# 6a. Path B Atomic pay_invoice in XLM -> LIVE Blend Testnet V2 Pool (CCEB...)
INV_BLEND_XLM=1001
W_BLEND_XLM="$(encode_w_address "$TREASURY_ID" "$INV_BLEND_XLM")"
echo "  [6a] Path B Atomic pay_invoice (XLM -> LIVE Blend V2)"
echo "       Invoice #$INV_BLEND_XLM W... = $W_BLEND_XLM"
LOG_6A="$(mktemp)"
stellar contract invoke \
  --id "$TREASURY_ID" \
  --source muxflow-demo-buyer \
  --network "$NETWORK" \
  -- pay_invoice \
    --from "$BUYER_PK" \
    --to "$W_BLEND_XLM" \
    --asset "$XLM_SAC" \
    --amount 250000000 >"$LOG_6A" 2>&1
TX_BLEND_ATOMIC="$(extract_tx_hash < "$LOG_6A")"
echo "       ✓ LIVE Blend V2 Supply TX: $TX_BLEND_ATOMIC"
tail -n 2 "$LOG_6A"
rm -f "$LOG_6A"

# 6b. Path A Direct SAC transfer to W... + reconcile_and_sweep (XLM -> LIVE Blend V2)
INV_DIRECT_XLM=1002
W_DIRECT_XLM="$(encode_w_address "$TREASURY_ID" "$INV_DIRECT_XLM")"
echo "  [6b] Path A Direct CAP-84 SAC transfer (buyer -> W...) + reconcile_and_sweep"
echo "       Invoice #$INV_DIRECT_XLM W... = $W_DIRECT_XLM"
LOG_6B1="$(mktemp)"
stellar contract invoke \
  --id "$XLM_SAC" \
  --source muxflow-demo-buyer \
  --network "$NETWORK" \
  -- transfer \
    --from "$BUYER_PK" \
    --to "$W_DIRECT_XLM" \
    --amount 150000000 >"$LOG_6B1" 2>&1
TX_PATH_A_TRANSFER="$(extract_tx_hash < "$LOG_6B1")"
echo "       ✓ Path A Direct SAC Transfer TX: $TX_PATH_A_TRANSFER"
rm -f "$LOG_6B1"

LOG_6B2="$(mktemp)"
stellar contract invoke \
  --id "$TREASURY_ID" \
  --source muxflow-relayer \
  --network "$NETWORK" \
  -- reconcile_and_sweep \
    --invoice_id "$INV_DIRECT_XLM" \
    --asset "$XLM_SAC" \
    --amount 150000000 \
    --payer "$BUYER_PK" >"$LOG_6B2" 2>&1
TX_PATH_A_SWEEP="$(extract_tx_hash < "$LOG_6B2")"
echo "       ✓ Path A Reconcile & Sweep TX:   $TX_PATH_A_SWEEP"
tail -n 2 "$LOG_6B2"
rm -f "$LOG_6B2"

# 6c. Path B Atomic pay_invoice in Testnet USDT0 -> MockYieldVault
INV_USDT0=1003
W_USDT0="$(encode_w_address "$TREASURY_ID" "$INV_USDT0")"
echo "  [6c] Path B Atomic pay_invoice (USDT0 -> MockYieldVault)"
echo "       Invoice #$INV_USDT0 W... = $W_USDT0"
LOG_6C="$(mktemp)"
stellar contract invoke \
  --id "$TREASURY_ID" \
  --source muxflow-demo-buyer \
  --network "$NETWORK" \
  -- pay_invoice \
    --from "$BUYER_PK" \
    --to "$W_USDT0" \
    --asset "$USDT0_SAC" \
    --amount 500000000 >"$LOG_6C" 2>&1
TX_USDT0_PAY="$(extract_tx_hash < "$LOG_6C")"
echo "       ✓ USDT0 MockVault Pay TX:        $TX_USDT0_PAY"
tail -n 2 "$LOG_6C"
rm -f "$LOG_6C"

# 6d. LIVE withdraw_yield from Blend V2 Pool (10 XLM back to admin)
echo "  [6d] LIVE withdraw_yield (10 XLM from Blend Testnet V2 -> admin)"
LOG_6D="$(mktemp)"
stellar contract invoke \
  --id "$TREASURY_ID" \
  --source muxflow-admin \
  --network "$NETWORK" \
  -- withdraw_yield \
    --asset "$XLM_SAC" \
    --amount 100000000 \
    --destination "$ADMIN_PK" >"$LOG_6D" 2>&1
TX_WITHDRAW_YIELD="$(extract_tx_hash < "$LOG_6D")"
echo "       ✓ LIVE Blend Withdraw TX:        $TX_WITHDRAW_YIELD"
tail -n 2 "$LOG_6D"
rm -f "$LOG_6D"

echo ""
echo "[7/7] Updating config/testnet.json with live Contract IDs & verified TX hashes..."
node - "$CONFIG_FILE" \
  "$TREASURY_ID" \
  "$MOCK_VAULT_ID" \
  "$ADMIN_PK" \
  "$RELAYER_PK" \
  "$BUYER_PK" \
  "$USDT0_ISSUER_PK" \
  "$USDT0_SAC" \
  "$TX_DEPLOY_VAULT" \
  "$TX_DEPLOY_TREASURY" \
  "$TX_DEPLOY_USDT0" \
  "$TX_CONFIGURE_ROUTES" \
  "$TX_BLEND_ATOMIC" \
  "$TX_PATH_A_TRANSFER" \
  "$TX_PATH_A_SWEEP" \
  "$TX_USDT0_PAY" \
  "$TX_WITHDRAW_YIELD" <<'NODE'
const fs = require("fs");
const [
  configPath,
  treasuryId,
  mockVaultId,
  adminPk,
  relayerPk,
  buyerPk,
  usdt0Issuer,
  usdt0Sac,
  txDeployVault,
  txDeployTreasury,
  txDeployUsdt0,
  txConfigRoutes,
  txBlendAtomic,
  txPathATransfer,
  txPathASweep,
  txUsdt0Pay,
  txWithdrawYield,
] = process.argv.slice(2);

const cfg = JSON.parse(fs.readFileSync(configPath, "utf8"));
cfg.muxflowTreasuryContractId = treasuryId;
cfg.mockYieldVaultContractId = mockVaultId;
cfg.adminPublicKey = adminPk;
cfg.relayerPublicKey = relayerPk;
cfg.demoBuyerPublicKey = buyerPk;

cfg.assets.USDT0.issuer = usdt0Issuer;
cfg.assets.USDT0.sacContractId = usdt0Sac;
cfg.assets.USDT0.status = "deployed_live_testnet";

cfg.verifiedTxHashes = {
  deployMockYieldVault: txDeployVault,
  deployMuxflowTreasury: txDeployTreasury,
  deployTestnetUsdt0Sac: txDeployUsdt0,
  configureAssetRoutes: txConfigRoutes,
  blendSupplySmokeTest: txBlendAtomic,
  pathADirectTransfer: txPathATransfer,
  pathAReconcileSweep: txPathASweep,
  pathBAtomicPayInvoice: txBlendAtomic,
  usdt0MockVaultPayInvoice: txUsdt0Pay,
  withdrawYieldBlendV2: txWithdrawYield,
};

fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2) + "\n");
console.log("  ✓ Updated", configPath);
NODE

echo ""
echo "================================================================"
echo " LIVE TESTNET DEPLOYMENT & VERIFICATION COMPLETE!"
echo "================================================================"
echo " MuxFlowTreasury: $TREASURY_ID"
echo " MockYieldVault:  $MOCK_VAULT_ID"
echo " Testnet USDT0:   $USDT0_SAC"
echo "================================================================"
