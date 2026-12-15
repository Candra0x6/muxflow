"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import type { ErpWebhookPayload } from "@muxflow/w-compat";
import { ASSET_LIST, type AssetKey } from "@/lib/config";
import { buildErpFormatBundle, type ErpFormatBundle } from "@/lib/erp-transforms";
import {
  ActionButton,
  Badge,
  EmptyState,
  Loading,
  PageHead,
  Panel,
  Table,
  TxLink,
} from "@/components/app/ui";
import { Cross } from "@/components/arche/primitives/Square";
import { CopyButton } from "./CopyButton";
import { YieldBadge } from "./YieldBadge";

interface WebhookDeliveryItem {
  id: string;
  invoiceId: string;
  event: string;
  idempotencyKey: string;
  deliveredAt: string;
  httpStatus: number;
  signatureHeader: string;
  signingSecretHint: string;
  verified: boolean;
  rawBody: string;
  payload: ErpWebhookPayload;
  formats?: ErpFormatBundle;
}

interface InvoiceOption {
  invoiceId: string;
  assetKey: AssetKey;
  assetCode: string;
  amountFormatted: string;
  status: string;
}

type FormatTab = "canonical" | "jurnalMekari" | "xero" | "quickbooks";

interface VerificationState {
  mode: "authentic" | "tampered";
  valid: boolean;
  algorithm: string;
  checkedAt: string;
  note: string;
}

const CONFIGURED_ENDPOINTS = [
  {
    id: "jurnal",
    name: "Jurnal Mekari ID",
    url: "https://erp-sandbox.muxflow.dev/webhooks/jurnal-mekari",
    region: "Indonesia (ID)",
    events: ["invoice.reconciled", "invoice.yield_supplied"],
    formatTab: "jurnalMekari" as FormatTab,
  },
  {
    id: "xero",
    name: "Xero Accounting",
    url: "https://erp-sandbox.muxflow.dev/webhooks/xero",
    region: "Global",
    events: ["invoice.reconciled", "invoice.yield_supplied"],
    formatTab: "xero" as FormatTab,
  },
  {
    id: "quickbooks",
    name: "QuickBooks Online",
    url: "https://erp-sandbox.muxflow.dev/webhooks/quickbooks",
    region: "US / EU",
    events: ["invoice.reconciled", "invoice.yield_supplied"],
    formatTab: "quickbooks" as FormatTab,
  },
  {
    id: "canonical",
    name: "MuxFlow Canonical",
    url: "https://erp-sandbox.muxflow.dev/webhooks/canonical",
    region: "CAP-84 Standard",
    events: ["invoice.reconciled", "invoice.yield_supplied"],
    formatTab: "canonical" as FormatTab,
  },
] as const;

const FORMAT_TABS: Array<{ id: FormatTab; label: string }> = [
  { id: "canonical", label: "Canonical" },
  { id: "jurnalMekari", label: "Jurnal Mekari" },
  { id: "xero", label: "Xero" },
  { id: "quickbooks", label: "QuickBooks" },
];

function tamperOneByte(rawBody: string): string {
  const amountMatch = rawBody.match(/"amountFormatted":"(\d+)/);
  if (amountMatch && amountMatch.index !== undefined) {
    const pos = amountMatch.index + `"amountFormatted":"`.length;
    const orig = rawBody[pos] ?? "1";
    const flipped = orig === "9" ? "8" : String(Number(orig) + 1);
    return rawBody.slice(0, pos) + flipped + rawBody.slice(pos + 1);
  }
  const lastChar = rawBody.slice(-1);
  return rawBody.slice(0, -1) + (lastChar === "}" ? " }" : "!");
}

export function WebhooksManagerView() {
  const [deliveries, setDeliveries] = useState<WebhookDeliveryItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FormatTab>("canonical");

  const [verifying, setVerifying] = useState<"authentic" | "tampered" | null>(null);
  const [verification, setVerification] = useState<VerificationState | null>(null);

  const [testInvoiceId, setTestInvoiceId] = useState("1001");
  const [testAssetKey, setTestAssetKey] = useState<AssetKey>("XLM");
  const [sendingTest, setSendingTest] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchAll = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const [whRes, invRes] = await Promise.all([
        fetch("/api/webhooks", { cache: "no-store" }),
        fetch("/api/invoices", { cache: "no-store" }),
      ]);

      if (whRes.ok) {
        const whJson = (await whRes.json()) as {
          deliveries?: WebhookDeliveryItem[];
        };
        const list = whJson.deliveries ?? [];
        setDeliveries(list);
        setSelectedId((prev) =>
          prev && list.some((d) => d.id === prev) ? prev : (list[0]?.id ?? null),
        );
      }

      if (invRes.ok) {
        const invJson = (await invRes.json()) as { invoices?: InvoiceOption[] };
        const invList = invJson.invoices ?? [];
        setInvoices(invList);
        if (invList.length > 0 && !invList.some((i) => i.invoiceId === testInvoiceId)) {
          setTestInvoiceId(invList[0]!.invoiceId);
          setTestAssetKey(invList[0]!.assetKey);
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [testInvoiceId]);

  useEffect(() => {
    void fetchAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = useMemo(
    () => deliveries.find((d) => d.id === selectedId) ?? deliveries[0] ?? null,
    [deliveries, selectedId],
  );

  const formattedPayloadText = useMemo(() => {
    if (!selected) return "";
    const bundle = selected.formats ?? buildErpFormatBundle(selected.payload);
    return JSON.stringify(bundle[activeTab], null, 2);
  }, [selected, activeTab]);

  async function runVerification(mode: "authentic" | "tampered") {
    if (!selected) return;
    setVerifying(mode);
    setVerification(null);

    const payloadBody = mode === "authentic" ? selected.rawBody : tamperOneByte(selected.rawBody);

    try {
      const res = await fetch("/api/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          rawBody: payloadBody,
          signatureHeader: selected.signatureHeader,
          toleranceSec: 86400,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        valid?: boolean;
        algorithm?: string;
        checkedAt?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setVerification({
          mode,
          valid: false,
          algorithm: "HMAC-SHA256",
          checkedAt: new Date().toISOString(),
          note: json.error ?? "Verification request failed.",
        });
        return;
      }

      setVerification({
        mode,
        valid: Boolean(json.valid),
        algorithm: json.algorithm ?? "HMAC-SHA256 (timingSafeEqual)",
        checkedAt: json.checkedAt ?? new Date().toISOString(),
        note:
          mode === "authentic"
            ? json.valid
              ? "Authentic payload matches X-MuxFlow-Signature digest with zero drift."
              : "Signature rejected — verify secret or replay timestamp window."
            : json.valid
              ? "Unexpected match on tampered payload."
              : "Tamper detected: mutating 1 byte of the raw body immediately invalidates the HMAC-SHA256 signature.",
      });
    } finally {
      setVerifying(null);
    }
  }

  async function handleSendTestWebhook(e: React.FormEvent) {
    e.preventDefault();
    setSendingTest(true);
    setSendFeedback(null);

    const cleanedId = testInvoiceId.trim();
    if (!/^\d+$/.test(cleanedId)) {
      setSendFeedback({ ok: false, text: "Invoice ID must be a positive unsigned integer." });
      setSendingTest(false);
      return;
    }

    try {
      const existsLocally = invoices.some((i) => i.invoiceId === cleanedId);
      if (!existsLocally) {
        const createRes = await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            invoiceId: cleanedId,
            assetKey: testAssetKey,
            amount: "12.50",
            buyerName: "Webhook Test Counterparty",
            destinationCity: "Developer Testnet Sandbox",
            reference: `Test Webhook Event #${cleanedId}`,
          }),
        });
        if (!createRes.ok && createRes.status !== 409) {
          const errJson = (await createRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error ?? `Failed to register invoice #${cleanedId}`);
        }
      }

      const signRes = await fetch("/api/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sign",
          invoiceId: cleanedId,
        }),
      });
      const signJson = (await signRes.json()) as {
        ok?: boolean;
        delivery?: WebhookDeliveryItem;
        error?: string;
      };

      if (!signRes.ok || !signJson.ok || !signJson.delivery) {
        throw new Error(signJson.error ?? "Failed to sign test webhook");
      }

      const created = signJson.delivery;
      setDeliveries((prev) => [created, ...prev.filter((d) => d.id !== created.id)]);
      setSelectedId(created.id);
      setVerification(null);
      setSendFeedback({
        ok: true,
        text: `Signed & delivered 200 OK webhook for Invoice #${created.invoiceId} (${created.payload.invoice.assetCode}).`,
      });
    } catch (err) {
      setSendFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Test webhook delivery failed.",
      });
    } finally {
      setSendingTest(false);
    }
  }

  return (
    <div className="flex flex-col gap-[28px]">
      <PageHead
        eyebrow="HMAC-SHA256 SIGNED ERP WEBHOOKS"
        title="Webhooks"
        description="Automatic double-entry reconciliation events emitted when CAP-84 W… invoices settle and route into Blend v2.1 or MockVault yield."
        aside={
          <ActionButton
            tone="secondary"
            size="small"
            label={refreshing ? "Syncing…" : "Refresh Deliveries"}
            hoverLabel={refreshing ? "Syncing…" : "Poll /api/webhooks"}
            onClick={() => void fetchAll(true)}
            disabled={refreshing}
          />
        }
      />

      {/* Send Test Webhook Panel */}
      <Panel
        eyebrow="LIVE SIGNER · POST /API/WEBHOOKS"
        title="Send Test Webhook"
        description="Signs a live POST /api/webhooks payload with X-MuxFlow-Signature and appends it to the delivery stream."
        aside={<Badge tone="live">TIMING-SAFE HMAC</Badge>}
      >
        <form
          onSubmit={(e) => void handleSendTestWebhook(e)}
          className="flex flex-wrap items-end justify-between gap-[16px]"
        >
          <div className="flex flex-wrap items-end gap-[14px]">
            <div>
              <label
                htmlFor="wh-inv-id"
                className="arche-mono mb-[6px] block text-[11px] tracking-[0.06em] text-app-faint uppercase"
              >
                Invoice ID (u64)
              </label>
              <input
                id="wh-inv-id"
                type="text"
                list="existing-invoice-ids"
                value={testInvoiceId}
                onChange={(e) => {
                  setTestInvoiceId(e.target.value);
                  const matched = invoices.find((i) => i.invoiceId === e.target.value);
                  if (matched) setTestAssetKey(matched.assetKey);
                }}
                className="wl-field h-[36px] w-[150px] px-[12px] text-[13px] tabular-nums"
                placeholder="1001"
              />
              <datalist id="existing-invoice-ids">
                {invoices.map((inv) => (
                  <option key={inv.invoiceId} value={inv.invoiceId}>
                    #{inv.invoiceId} · {inv.assetCode} ({inv.amountFormatted})
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="wh-asset"
                className="arche-mono mb-[6px] block text-[11px] tracking-[0.06em] text-app-faint uppercase"
              >
                SAC Asset Route
              </label>
              <select
                id="wh-asset"
                value={testAssetKey}
                onChange={(e) => setTestAssetKey(e.target.value as AssetKey)}
                className="wl-field h-[36px] px-[12px] text-[13px]"
              >
                {ASSET_LIST.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.symbol} ({a.key})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ActionButton
            type="submit"
            tone="primary"
            size="xs"
            label={sendingTest ? "Signing…" : "Send Test Webhook"}
            hoverLabel="Sign & Deliver"
            disabled={sendingTest}
          />
        </form>

        {sendFeedback && (
          <div
            role="status"
            className={`arche-mono mt-[16px] flex items-center gap-[8px] border border-dashed px-[14px] py-[10px] text-[12px] ${
              sendFeedback.ok
                ? "border-[#059669] bg-[#059669]/10 text-[#047857]"
                : "border-app-alert bg-app-alert/5 text-app-alert"
            }`}
          >
            {sendFeedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{sendFeedback.text}</span>
          </div>
        )}
      </Panel>

      {/* Configured ERP Endpoints Table */}
      <Panel
        eyebrow="IDEMPOTENT · RETRY-SAFE"
        title={`Configured ERP Endpoints (${CONFIGURED_ENDPOINTS.length})`}
        aside={<Badge tone="emerald">4 ADAPTERS ACTIVE</Badge>}
      >
        <Table>
          <thead>
            <tr>
              <th>ERP Target</th>
              <th>Endpoint URL</th>
              <th>Subscribed Events</th>
              <th>Status</th>
              <th className="text-right">Payload Preview</th>
            </tr>
          </thead>
          <tbody>
            {CONFIGURED_ENDPOINTS.map((ep) => {
              const isSelectedTab = activeTab === ep.formatTab;
              return (
                <tr key={ep.id}>
                  <td>
                    <div className="font-semibold text-black">{ep.name}</div>
                    <div className="text-[11px] text-app-faint">{ep.region}</div>
                  </td>
                  <td className="text-[12px] text-app-muted">{ep.url}</td>
                  <td>
                    <div className="flex flex-wrap gap-[6px]">
                      {ep.events.map((ev) => (
                        <Badge key={ev} tone="neutral">
                          {ev}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td>
                    <Badge tone="emerald">ENABLED · 200 OK</Badge>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => setActiveTab(ep.formatTab)}
                      className={`arche-mono app-focus inline-flex h-[28px] cursor-pointer items-center border px-[10px] text-[11px] font-semibold uppercase transition-colors ${
                        isSelectedTab
                          ? "border-arche-accent bg-arche-accent text-white"
                          : "border-dashed border-arche-line bg-arche-bg text-black/75 hover:border-arche-accent hover:text-arche-accent"
                      }`}
                    >
                      {isSelectedTab ? "Viewing" : "View Schema"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Panel>

      {/* Split View: Live Delivery History + Payload & Signature Inspector */}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-12">
        {/* Left: Live Delivery History */}
        <Panel
          eyebrow="GET /API/WEBHOOKS"
          title={`Delivery History (${deliveries.length})`}
          className="lg:col-span-5"
        >
          {loading ? (
            <Loading label="Loading live webhook deliveries…" />
          ) : deliveries.length === 0 ? (
            <EmptyState title="No deliveries yet">
              Send a test webhook above to sign and inspect a live HMAC-SHA256 ERP payload.
            </EmptyState>
          ) : (
            <div className="max-h-[640px] overflow-y-auto">
              <Table>
                <thead>
                  <tr>
                    <th>Event / Invoice</th>
                    <th>Amount &amp; Yield</th>
                    <th className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.map((d) => {
                    const isSelected = selected?.id === d.id;
                    return (
                      <tr
                        key={d.id}
                        onClick={() => {
                          setSelectedId(d.id);
                          setVerification(null);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-app-wash" : "hover:bg-black/[0.02]"
                        }`}
                      >
                        <td className="align-top">
                          <div className="flex items-center gap-[6px]">
                            <Cross className={isSelected ? "" : "opacity-0"} />
                            <span className="font-semibold text-black">{d.event}</span>
                          </div>
                          <div className="mt-[4px] pl-[11px] text-[11px] text-app-faint">
                            #{d.invoiceId} · {new Date(d.deliveredAt).toLocaleTimeString()}
                          </div>
                        </td>
                        <td className="align-top">
                          <div className="font-semibold text-black">
                            {d.payload.invoice.amountFormatted} {d.payload.invoice.assetCode}
                          </div>
                          <div className="mt-[4px]">
                            <YieldBadge adapter={d.payload.yield.adapter} compact />
                          </div>
                        </td>
                        <td className="align-top text-right">
                          <Badge tone="emerald">{d.httpStatus} OK</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          )}
        </Panel>

        {/* Right: Payload & Signature Inspector */}
        <Panel
          eyebrow="CRYPTOGRAPHIC INSPECTOR"
          title="Payload & Signature Inspector"
          description={
            selected ? `${selected.id} · Invoice #${selected.invoiceId} · ${selected.idempotencyKey}` : undefined
          }
          aside={
            selected?.payload.ledger.txHash ? (
              <TxLink hash={selected.payload.ledger.txHash} label="Stellar Expert TX" />
            ) : undefined
          }
          className="lg:col-span-7"
        >
          {!selected ? (
            <EmptyState title="Select a delivery">
              Choose any webhook delivery on the left to verify its X-MuxFlow-Signature header and inspect ERP JSON schemas.
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-[16px]">
              {/* Signature Header Box */}
              <div className="arche-code arche-mono bg-[#111111] p-[14px] text-white">
                <div className="mb-[8px] flex flex-wrap items-center justify-between gap-[8px] border-b border-dashed border-white/20 pb-[8px]">
                  <span className="text-[11px] tracking-[0.06em] text-white/60 uppercase">
                    X-MuxFlow-Signature (HMAC-SHA256)
                  </span>
                  <CopyButton value={selected.signatureHeader} label="Copy Header" variant="dark" />
                </div>
                <div className="break-all text-[12px] leading-[19px] text-emerald-300">
                  {selected.signatureHeader}
                </div>
              </div>

              {/* Verify Authentic + 1-Byte Tamper Interactive Controls */}
              <div className="flex flex-wrap items-center justify-between gap-[12px] border border-dashed border-arche-line bg-white p-[14px]">
                <span className="arche-mono text-[12px] text-app-muted">
                  Live Server Check (<code className="text-black">POST /api/webhooks</code>)
                </span>
                <div className="flex flex-wrap items-center gap-[10px]">
                  <ActionButton
                    tone="accent"
                    size="xs"
                    label={verifying === "authentic" ? "Verifying…" : "Verify Authentic"}
                    hoverLabel="Verify HMAC"
                    onClick={() => void runVerification("authentic")}
                    disabled={verifying !== null}
                  />
                  <button
                    type="button"
                    onClick={() => void runVerification("tampered")}
                    disabled={verifying !== null}
                    className="arche-mono app-focus inline-flex h-[36px] cursor-pointer items-center border border-app-alert bg-app-alert/8 px-[14px] text-[12px] font-semibold text-app-alert transition-colors hover:bg-app-alert hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {verifying === "tampered" ? "Testing Tamper…" : "Test 1-Byte Tamper"}
                  </button>
                </div>
              </div>

              {/* Live Verification Result Banner */}
              {verification && (
                <div
                  role="status"
                  className={`arche-mono flex items-start gap-[10px] border border-dashed p-[14px] text-[12px] ${
                    verification.valid
                      ? "border-[#059669] bg-[#059669]/10 text-[#047857]"
                      : "border-app-alert bg-app-alert/8 text-app-alert"
                  }`}
                >
                  {verification.valid ? (
                    <CheckCircle2 className="mt-[1px] h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-[1px] h-4 w-4 shrink-0" />
                  )}
                  <div className="space-y-[4px]">
                    <div className="font-semibold uppercase">
                      {verification.valid
                        ? "SIGNATURE VALID (200 OK)"
                        : "SIGNATURE REJECTED (401 INVALID_HMAC)"}
                      {" · "}
                      {verification.algorithm}
                    </div>
                    <p className="leading-[18px] text-black/80">{verification.note}</p>
                  </div>
                </div>
              )}

              {/* Dark #111111 JSON Viewer with ERP Format Switcher Tabs */}
              <div className="arche-code arche-mono bg-[#111111] text-white">
                <div className="flex flex-wrap items-center justify-between gap-[8px] border-b border-dashed border-white/20 px-[12px] py-[8px]">
                  <div className="flex flex-wrap items-center gap-[4px]">
                    {FORMAT_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`arche-mono app-focus cursor-pointer px-[10px] py-[5px] text-[11px] font-semibold uppercase transition-colors ${
                          activeTab === tab.id
                            ? "bg-arche-accent text-white"
                            : "text-white/65 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <CopyButton value={formattedPayloadText} label="Copy JSON" variant="dark" />
                </div>
                <pre className="max-h-[400px] overflow-auto p-[16px] text-[12px] leading-[19px] text-white">
                  <code>{formattedPayloadText}</code>
                </pre>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
