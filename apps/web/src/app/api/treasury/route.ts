import { NextResponse } from "next/server";
import { readLiveTreasurySnapshot } from "@/lib/stellar-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await readLiveTreasurySnapshot();
    return NextResponse.json(snapshot, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to read live Stellar Testnet treasury state",
      },
      { status: 500 },
    );
  }
}
