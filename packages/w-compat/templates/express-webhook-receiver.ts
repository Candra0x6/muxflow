/**
 * MuxFlow Signed ERP Webhook Receiver Example (Express / Node.js)
 *
 * Demonstrates:
 *  1. Reading the exact raw JSON body before parsing
 *  2. Constant-time HMAC-SHA256 verification + replay protection via @muxflow/w-compat
 *  3. Schema validation (including double-entry debit === credit check)
 *  4. Idempotent ERP ledger posting keyed by `payload.idempotencyKey`
 */
import http from "node:http";
import {
  ErpWebhookPayloadSchema,
  verifyWebhookSignature,
  type ErpWebhookPayload,
} from "@muxflow/w-compat";

const WEBHOOK_SECRET = process.env.MUXFLOW_WEBHOOK_SECRET ?? "whsec_replace_me";
const processedKeys = new Set<string>();

function readRawBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleMuxflowWebhook(payload: ErpWebhookPayload): Promise<void> {
  console.log(
    `[MuxFlow ERP] Reconciled INV #${payload.invoice.invoiceId} ` +
      `(${payload.invoice.amountFormatted} ${payload.invoice.assetCode}) ` +
      `via ${payload.invoice.settlementPath} -> ${payload.yield.adapter}`,
  );
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/muxflow") {
    res.writeHead(404).end("Not Found");
    return;
  }

  const rawBody = await readRawBody(req);
  const sigHeader = String(req.headers["x-muxflow-signature"] ?? "");

  if (!verifyWebhookSignature(rawBody, sigHeader, WEBHOOK_SECRET, 300)) {
    res.writeHead(401).end(JSON.stringify({ error: "Invalid or expired signature" }));
    return;
  }

  const parsed = ErpWebhookPayloadSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) {
    res.writeHead(400).end(JSON.stringify({ error: parsed.error.flatten() }));
    return;
  }

  const payload = parsed.data;
  if (processedKeys.has(payload.idempotencyKey)) {
    res.writeHead(200).end(JSON.stringify({ status: "duplicate_ignored" }));
    return;
  }

  await handleMuxflowWebhook(payload);
  processedKeys.add(payload.idempotencyKey);
  res.writeHead(200, { "content-type": "application/json" }).end(
    JSON.stringify({ status: "reconciled", idempotencyKey: payload.idempotencyKey }),
  );
});

server.listen(4040, () => {
  console.log("MuxFlow ERP webhook receiver listening on http://localhost:4040/webhooks/muxflow");
});
