import { NextRequest, NextResponse } from "next/server";
import { getOrCreateProfile, listLongTermMemories } from "@/lib/arkiv/queries";
import { withSession } from "@/lib/auth/with-session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withSession(async () => {
    try {
      const profile = await getOrCreateProfile();
      const result = await listLongTermMemories({
        profileKey: profile.arkivEntityKey,
        kind: request.nextUrl.searchParams.get("kind") ?? undefined,
        scopeType: request.nextUrl.searchParams.get("scopeType") ?? undefined,
        conversationKey: request.nextUrl.searchParams.get("conversationKey") ?? undefined,
        taskKey: request.nextUrl.searchParams.get("taskKey") ?? undefined,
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
