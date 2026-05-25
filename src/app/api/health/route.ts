import { NextResponse } from "next/server";
import { assertRequiredEnv, getEnv, getMissingRequiredEnv } from "@/lib/agent/config";
import {
  getLatestBlockStatus,
  getPublicArkivClient,
  getWriterQueueStatus,
} from "@/lib/arkiv/client";

export const runtime = "nodejs";

export async function GET() {
  const env = getEnv();
  const missing = getMissingRequiredEnv(env);

  if (missing.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        status: "misconfigured",
        missing,
      },
      { status: 500 },
    );
  }

  try {
    assertRequiredEnv();
    const [blockNumber, writerQueue, latestBlock] = await Promise.all([
      getPublicArkivClient().getBlockNumber(),
      getWriterQueueStatus(),
      getLatestBlockStatus(),
    ]);

    return NextResponse.json({
      ok: true,
      status:
        latestBlock.ageSeconds > 300 || writerQueue.pendingCount > 0 ? "degraded" : "ready",
      blockNumber: blockNumber.toString(),
      chain: env.ARKIV_CHAIN,
      latestBlock: {
        blockNumber: latestBlock.blockNumber.toString(),
        ageSeconds: latestBlock.ageSeconds,
        timestampMs: latestBlock.timestampMs,
      },
      writerQueue: {
        address: writerQueue.address,
        latestNonce: writerQueue.latestNonce,
        pendingNonce: writerQueue.pendingNonce,
        pendingCount: writerQueue.pendingCount,
        balance: writerQueue.balance.toString(),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        status: "error",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
