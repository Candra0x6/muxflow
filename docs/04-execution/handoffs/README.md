# MuxFlow Inter-Agent Handoff Log

This directory stores immutable, structured **Handoff Packets** posted by specialist roles at the end of every wave (or upon completing an epic) before a Quality Gate (`G1`–`G4`) is evaluated.

---

## 1. File Naming Convention

Use lowercase wave/gate prefixes and exact roster role names:

| Wave / Gate | Expected File Name | Producer Role | Consuming Role(s) |
| :--- | :--- | :--- | :--- |
| **Wave 1** | `w1-arch-lead.md` | `arch-lead` | `coordinator`, `pm-lead`, `sc-engineer`, `sdk-engineer` |
| **Wave 2** | `w2-sc-engineer.md` | `sc-engineer` | `qa-auditor`, `pm-lead`, `sdk-engineer`, `fe-engineer` |
| **Wave 2** | `w2-sdk-engineer.md` | `sdk-engineer` | `qa-auditor`, `pm-lead`, `fe-engineer` |
| **Gate G2** | `g2-qa-auditor.md` *(optional summary pointing to `../qa-audit-report.md`)* | `qa-auditor` | `coordinator`, `pm-lead` |
| **Wave 3** | `w3-sdk-engineer.md` | `sdk-engineer` | `qa-auditor`, `pm-lead`, `devrel-lead` |
| **Wave 3** | `w3-fe-engineer.md` | `fe-engineer` | `qa-auditor`, `pm-lead`, `devrel-lead` |
| **Gate G3** | `g3-qa-auditor.md` *(optional summary pointing to `../qa-audit-report.md`)* | `qa-auditor` | `coordinator`, `pm-lead` |
| **Wave 4** | `w4-devrel-lead.md` | `devrel-lead` | `pm-lead`, `coordinator`, Project Lead |

If a Gate returns `NEEDS_FIX`, append a revision suffix rather than overwriting history (e.g., `w2-sc-engineer-r2.md`).

---

## 2. Mandatory Handoff Packet Template

Every handoff file MUST follow this exact structure (from [agent-swarm-workflow.md](../agent-swarm-workflow.md)):

```markdown
## HANDOFF PACKET: [<ROLE>] → [<NEXT_ROLE(S)>]
- **Ticket(s):** T1.1, T1.2, T1.3, T1.4
- **Status:** READY_FOR_GATE | BLOCKED | NEEDS_FIX
- **Workspace / Branch:** `share/<role>` (or `main`)
- **Timestamp (UTC):** YYYY-MM-DDTHH:MM:SSZ

### 1. Files Created / Modified
- `<path/to/file>` — brief purpose

### 2. Published Interfaces & Artifacts (Downstream Contract)
- **Contract IDs (Stellar Testnet):** `<ID>` (verified only)
- **Verified TX Hashes:** `<hash>` + Stellar Expert URL
- **Exported APIs / Types / Config Keys:** exact signatures downstream agents must consume

### 3. Verification Evidence (Exact Commands Run)
- `<exact command>` → `<exact pass/fail output & metrics>`

### 4. Known Caveats / Notes for Downstream
- Important ABI quirks, asset routing notes, or environment constraints
```

---

## 3. Handoff Governance Rules

1. **Gate Enforcement:** No downstream wave begins until the upstream Handoff Packet is verified by `coordinator` + `pm-lead` (and `qa-auditor` at Gates `G2` and `G3`) and recorded in [../sprint-board.md](../sprint-board.md).
2. **Zero Fabricated Evidence:** Contract IDs, TX hashes, test counts, and build outputs MUST come from real executed commands in this workspace.
3. **Separation of Duties:** Authors never self-approve Quality Gates; `qa-auditor` never patches production code directly and routes defects back to the owning engineer via `coordinator` / `pm-lead`.
4. **Write Ownership:** `pm-lead` and `coordinator` maintain `docs/04-execution/handoffs/` and `docs/04-execution/sprint-board.md`.
