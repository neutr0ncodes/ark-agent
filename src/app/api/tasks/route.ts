import { NextRequest, NextResponse } from "next/server";
import { ensureUserWriterReady } from "@/lib/arkiv/user-wallet";
import { createTask } from "@/lib/arkiv/writes";
import { getOrCreateProfile, listTasks, listWorkingMemories } from "@/lib/arkiv/queries";
import { withSession } from "@/lib/auth/with-session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withSession(async () => {
    try {
      const conversationKey = request.nextUrl.searchParams.get("conversationKey") ?? undefined;
      const [tasks, workingMemories] = await Promise.all([
        listTasks({ conversationKey }),
        listWorkingMemories({ conversationKey }),
      ]);

      return NextResponse.json({
        ...tasks,
        workingMemories,
      });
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
      const task = await createTask({
        profileKey: profile.arkivEntityKey,
        conversationKey: body.conversationKey,
        ownerProfileKey: profile.arkivEntityKey,
        parentTaskKey: body.parentTaskKey,
        title: body.title,
        description: body.description ?? "",
        scopeType: "user",
        status: body.status ?? "active",
      });

      return NextResponse.json(task, { status: 201 });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 503 },
      );
    }
  });
}
