# 07 — Demo, Physical POS & Pitch Playbook

> **Owner Role:** DevRel & Pitch Lead  
> **Goal:** Make MuxFlow unmistakable in a 60-second hook, verifiable in 30 seconds via `npx muxflow-demo`, and unforgettable in the 3-minute walkthrough video.

---

## 1. The 60-Second Hook Pitch Script (Budi — Central Java Coffee Exporter)

> *"Meet Budi, a specialty coffee exporter in Central Java invoicing European and global buyers in stablecoins every month. Before Stellar Protocol 30 'Bell', giving every invoice a smart-contract address meant paying rent to deploy a separate contract per customer—or relying on classic memos that buyers routinely forget. With **MuxFlow** on CAP-84, **one single treasury contract** mints deterministic **`W...` muxed contract addresses** for a million invoices at zero deployment cost. Watch this counter POS: I generate Invoice #1042 for 25 XLM / EURC, scan the printed QR standee—and in one ledger close, ~5 seconds, the screen turns green: **Reconciled + Earning Blend Yield**. No memo errors, instant ERP webhook fired, and Budi's idle float is already earning yield in Blend v2.1. And for every builder adopting Protocol 30, we're also shipping `@muxflow/w-compat` and `npx muxflow-demo` so you can verify three live `W...` invoices on Testnet in twenty seconds."*

---

## 2. Physical Demo Strategy (Zero Hardware Risk, Maximum Visual Punch)

Instead of risking last-minute ESP32 Wi-Fi/OLED solder or driver bugs, we execute the **Printable QR Standee + Mobile/Tablet POS** setup:
1. **Printed Table Tent / Acrylic QR Standee:** Print a crisp A6 card generated directly from `/pos/standee` showing:
   - **"MuxFlow Counter Terminal — Budi Specialty Coffee"**
   - Base Treasury Contract (`C...`) badge + dynamic/sample Invoice QR code (`W...`)
   - Protocol 30 Bell (`CAP-84`) + Blend v2.1 badges
2. **Phone/Tablet Running `/pos`:** Place a phone/tablet next to the standee on the desk running MuxFlow POS in full-screen dark/light fintech mode.
3. **Live Camera Capture Sequence:**
   - Cashier enters amount → QR updates live showing the 69-char `W...` address (`0xb0` verified).
   - Second phone (or laptop Freighter / 1-click Testnet payer) sends payment.
   - Within ~5 seconds (1 ledger close), the POS screen flashes crisp **Emerald Green**:
     - **`✓ RECONCILED + EARNING BLEND YIELD`**
     - Shows `Invoice #1042`, `to_muxed_id: 1042`, live Blend V2 Pool link, and `ERP Webhook Sent (200 OK)`.

*(Optional Appendix: If Project Lead decides later to attach an ESP32 + OLED, `/api/pos/status/:invoiceId` exposes a lightweight 120-byte JSON endpoint `{"id":1042,"w":"W...","st":"PAID_YIELD","apy":4.8}` that an ESP32 can poll over HTTP with zero backend changes.)*

---

## 3. 3-Minute Demo Video Storyboard

| Timestamp | Visual | Key Proof Point |
| :---: | :--- | :--- |
| **0:00–0:30** | Physical desk shot: Printed QR Standee + Phone POS (`/pos`) + Live Payment → **5-second Green Confirmation** | **Working Product + Market Fit** (immediate "aha!" moment) |
| **0:30–1:05** | Merchant Dashboard (`/` & `/invoices`): 1 single `C...` contract hosting multiple `W...` invoices, live Blend v2.1 yield balance + `[LIVE BLEND V2]` vs `[MOCK VAULT]` honesty badge | **Innovation** (CAP-84 + Blend v2.1 composability) |
| **1:05–1:40** | Live **Stellar Expert** tab showing real Testnet tx, native CAP-84 `transfer` event with `data.map.to_muxed_id`, and Blend pool `submit(SupplyCollateral)` sub-invocation | **Technical Credibility** (verifiable on-chain evidence) |
| **1:40–2:15** | `@muxflow/w-compat` Playground (`/compat`) + ERP Webhook Inspector (HMAC-SHA256 verified Jurnal/Xero JSON) + VS Code brief pan of Rust `DataKey::Invoice(u64)` (zero `W...` storage keys!) | **Code Quality + Judge Connection** (Alex Cordeiro, Tori Samples, Justin Rice) |
| **2:15–2:50** | Terminal screen running `npx muxflow-demo`: generates 3 `W...` addresses on 1 contract, pays them live on Testnet, prints all Stellar Expert links | **Remote Judge Verifiability** |
| **2:50–3:00** | Closing card: Repo URL, Live App URL, Testnet Contract IDs, `npx muxflow-demo` command | Clean call-to-action |

---

## 4. DoraHacks Submission Checklist (Pre-Dec 29 Gate)

- [ ] Public GitHub repository with clean commit history starting **14 Dec 2026**
- [ ] Root `README.md` with:
  - 1-sentence pitch & architecture diagram
  - Verified **Stellar Testnet Contract IDs** (`MuxFlowTreasury`, `MockYieldVault`, `Blend Testnet V2 Pool`)
  - **5+ real Stellar Expert Testnet transaction hashes** (Path A direct `W...`, Path B atomic `pay_invoice`, Blend supply, merchant withdraw)
  - Clear **Transparency Section** explaining Live Blend Testnet V2 (`XLM`, Blend `USDC`) vs `MockYieldVault` (`EURC`, Circle `USDC`, `USDT0`)
  - Exact 1-command `npx muxflow-demo` instructions + local dev commands
- [ ] Live hosted web app URL (Cloudflare Pages `https://muxflow.pages.dev` or Vercel — **zero personal names/emails in URL or metadata!**)
- [ ] 3-minute HD demo video uploaded & linked on DoraHacks
- [ ] All tests passing (`cargo test`, `pnpm test`, `pnpm build`) on a clean clone
