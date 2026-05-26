import { NextRequest, NextResponse } from "next/server";
import { listResearchSources } from "@/lib/arkiv/queries";
import { withSession } from "@/lib/auth/with-session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withSession(async () => {
    try {
      const result = await listResearchSources({
        conversationKey: request.nextUrl.searchParams.get("conversationKey") ?? undefined,
        taskKey: request.nextUrl.searchParams.get("taskKey") ?? undefined,
        longTermMemoryKey: request.nextUrl.searchParams.get("longTermMemoryKey") ?? undefined,
        cursor: request.nextUrl.searchParams.get("cursor"),
      });

      return NextResponse.json(result);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 503 },
      );
    }
  });
}
