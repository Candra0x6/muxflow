## HANDOFF PACKET: [sdk-engineer] → [qa-auditor, fe-engineer, pm-lead]
- **Ticket(s):** T3.1, T3.2, T3.3, T3.4, T3.5 (EPIC-3: `@muxflow/w-compat` SDK & ERP Webhooks)
- **Status:** `READY_FOR_GATE` *(Pending Gate G2 `qa-auditor` sign-off)*
- **Workspace / Branch:** `main` (`packages/w-compat/**`)
- **Timestamp (UTC):** 2026-12-14T18:10:47Z

---

### 1. Files Created / Modified
- `packages/w-compat/package.json`, `tsconfig.json` — ESM TypeScript package on `typescript@7.0.2`, `@stellar/stellar-sdk@^17.5.0`, `zod@^4.6.7`, `vitest@5.1.2`
- `packages/w-compat/src/strkey.ts` — `U64_MAX`, `STRKEY_VERSION_BYTES`, `normalizeInvoiceId`, `detectAddressKind`, `validateStellarAddress`, `encodeInvoiceAddress`, `decodeInvoiceAddress`, `isValidWAddress`, `extractContractId`
- `packages/w-compat/src/events.ts` — `parseSacTransferEvent` handling both legacy scalar `i128` and Protocol 30 CAP-84 `Map { amount, to_muxed_id }` XDR events
- `packages/w-compat/src/wallet-probe.ts` — `WALLET_COMPAT_MATRIX`, `recommendSettlementMode`, `probeSdkWCompat`, `probeRpcWCompat`
- `packages/w-compat/src/webhook.ts` — `AccountingEntrySchema`, `ErpWebhookPayloadSchema`, `formatTokenAmount`, `buildErpWebhookPayload`, `signWebhookPayload`, `verifyWebhookSignature`
- `packages/w-compat/src/index.ts` — Barrel exports + subpath exports (`./strkey`, `./events`, `./wallet-probe`, `./webhook`)
- `packages/w-compat/templates/`:
  - `xero-invoice-paid.json`
  - `quickbooks-payment.json`
  - `jurnal-mekari-id.json`
  - `express-webhook-receiver.ts`
- `packages/w-compat/tests/`:
  - `strkey.test.ts`, `events.test.ts`, `wallet-probe.test.ts`, `webhook.test.ts`

---

### 2. Published Interfaces & Artifacts (Downstream Contract)
- **Workspace Package:** `@muxflow/w-compat` (`0.1.0`)
- **Exported Entrypoints:** `@muxflow/w-compat`, `@muxflow/w-compat/strkey`, `@muxflow/w-compat/events`, `@muxflow/w-compat/wallet-probe`, `@muxflow/w-compat/webhook`
- **Key Types:** `StellarAddressKind`, `DecodedMuxedContract`, `ValidationReport`, `ParsedSacTransferEvent`, `RecommendedSettlementMode`, `WalletCompatResult`, `KnownWalletId`, `WalletCompatProfile`, `ErpWebhookPayload`, `AccountingEntry`, `BuildWebhookInput`

---

### 3. Verification Evidence (Reported by `sdk-engineer` — Pending `qa-auditor` Audit)
- `pnpm --filter @muxflow/w-compat build` → Clean TypeScript `7.0.2` compilation to `dist/` with `.d.ts` declarations
- `pnpm --filter @muxflow/w-compat test` → **22/22 Vitest tests passed** across `strkey`, `events`, `wallet-probe`, and `webhook` suites

---

### 4. Known Caveats / Notes for Downstream (Wave 3 & Gate G2)
- **`qa-auditor`:** Verify timing-safe HMAC signature comparison + replay timestamp window in `webhook.ts`, CAP-84 `0xb0` byte validation & `0n`/`u64::MAX`/bad-CRC16 coverage in `strkey.ts`, and `to_muxed_id` XDR decoding in `events.ts`.
- **`devrel-lead` (Wave 4) / `T3.4` note:** Confirm `packages/w-compat/README.md` is authored/polished before Gate G4 submission (check during G2/Wave 4).
- **`fe-engineer` & `sdk-engineer` (Wave 3):** Import `@muxflow/w-compat` directly via workspace dependency in `apps/web` (Dashboard, POS, `/compat`, Reconciler API) and `packages/muxflow-demo` CLI.
