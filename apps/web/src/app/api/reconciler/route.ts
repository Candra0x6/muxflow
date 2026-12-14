import { NextResponse } from "next/server";
import { TESTNET_CONFIG } from "@/lib/config";
import { fetchReconcilerEvents } from "@/lib/stellar-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await fetchReconcilerEvents();
    return NextResponse.json(
      {
        treasuryContractId: TESTNET_CONFIG.contracts.muxflowTreasuryId,
        ...data,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch reconciler events" },
      { status: 500 },
    );
  }
}
