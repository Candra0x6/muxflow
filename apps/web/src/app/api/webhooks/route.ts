import { NextResponse } from "next/server";
import { z } from "zod";
import { U64_MAX, verifyWebhookSignature } from "@muxflow/w-compat";
import { buildErpFormatBundle } from "@/lib/erp-transforms";
import {
  DEMO_WEBHOOK_SECRET,
  createSignedWebhookRecord,
  getInvoiceById,
  listWebhooks,
  saveWebhookDelivery,
} from "@/lib/store";

export const dynamic = "force-dynamic";

function isValidU64Str(val: string): boolean {
  try {
    if (!/^\d+$/.test(val)) return false;
    const bi = BigInt(val);
    return bi >= 0n && bi <= U64_MAX;
  } catch {
    return false;
  }
}

const PostWebhookSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("sign"),
    invoiceId: z
      .string()
      .regex(/^\d+$/)
      .refine(isValidU64Str, `invoiceId must be within uint64 bounds (0..${U64_MAX.toString()})`),
    secret: z.string().min(4).max(128).optional(),
  }),
  z.object({
    action: z.literal("verify"),
    rawBody: z.string().min(2),
    signatureHeader: z.string().min(4),
    secret: z.string().min(1).optional(),
    toleranceSec: z.number().int().min(0).max(86400).optional(),
  }),
]);

export async function GET() {
  const deliveries = listWebhooks().map((w) => ({
    ...w,
    formats: buildErpFormatBundle(w.payload),
  }));

  return NextResponse.json(
    {
      defaultSecret: DEMO_WEBHOOK_SECRET,
      count: deliveries.length,
      deliveries,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  try {
    const parsed = PostWebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid webhook action payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    if (parsed.data.action === "verify") {
      const secret = parsed.data.secret ?? DEMO_WEBHOOK_SECRET;
      const valid = verifyWebhookSignature(
        parsed.data.rawBody,
        parsed.data.signatureHeader,
        secret,
        parsed.data.toleranceSec ?? 3600,
      );
      return NextResponse.json({
        ok: true,
        action: "verify",
        valid,
        algorithm: "HMAC-SHA256 (timingSafeEqual)",
        checkedAt: new Date().toISOString(),
      });
    }

    const invoice = getInvoiceById(parsed.data.invoiceId);
    if (!invoice) {
      return NextResponse.json(
        { ok: false, error: `Invoice #${parsed.data.invoiceId} not found` },
        { status: 404 },
      );
    }

    const secret = parsed.data.secret ?? DEMO_WEBHOOK_SECRET;
    const delivery = createSignedWebhookRecord(invoice, { secret });
    saveWebhookDelivery(delivery);

    return NextResponse.json({
      ok: true,
      action: "sign",
      delivery: {
        ...delivery,
        formats: buildErpFormatBundle(delivery.payload),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Webhook operation failed" },
      { status: 500 },
    );
  }
}
