import { NextRequest, NextResponse } from "next/server";
import { ensureUserWriterReady } from "@/lib/arkiv/user-wallet";
import { createConversation } from "@/lib/arkiv/writes";
import { getOrCreateProfile, listConversations } from "@/lib/arkiv/queries";
import { withSession } from "@/lib/auth/with-session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withSession(async () => {
    try {
      const cursor = request.nextUrl.searchParams.get("cursor");
      const result = await listConversations(cursor);
      return NextResponse.json(result);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 503 },
      );
    }
  });
}

export async function POST(request: Request) {
  return withSession(async () => {
    try {
      await ensureUserWriterReady();
      const body = await request.json();
      const profile = await getOrCreateProfile();
      const conversation = await createConversation({
        profileKey: profile.arkivEntityKey,
        title: body.title ?? "New research thread",
      });
      return NextResponse.json(conversation, { status: 201 });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 503 },
      );
    }
  });
}
