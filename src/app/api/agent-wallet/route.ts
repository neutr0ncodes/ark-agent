import { NextResponse } from "next/server";
import { getAgentWalletStatus } from "@/lib/arkiv/user-wallet";
import { withSession } from "@/lib/auth/with-session";

export const runtime = "nodejs";

export async function GET() {
  return withSession(async () => {
    try {
      const status = await getAgentWalletStatus();
      return NextResponse.json(status);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 503 },
      );
    }
  });
}
