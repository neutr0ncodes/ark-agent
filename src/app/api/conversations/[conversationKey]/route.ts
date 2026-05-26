import { NextResponse } from "next/server";
import {
  getConversation,
  listLongTermMemories,
  listMessages,
  listReflections,
  listResearchSources,
  listTasks,
  listWorkingMemories,
} from "@/lib/arkiv/queries";
import { ensureUserWriterReady } from "@/lib/arkiv/user-wallet";
import { deleteConversation } from "@/lib/arkiv/writes";
import { withSession } from "@/lib/auth/with-session";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/conversations/[conversationKey]">,
) {
  return withSession(async () => {
    try {
      const { conversationKey } = await context.params;
      const conversation = await getConversation(conversationKey);

      if (!conversation) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
      }

      const [messages, tasks, memories, sources, workingMemories] = await Promise.all([
        listMessages(conversationKey),
        listTasks({ conversationKey }),
        listLongTermMemories({ conversationKey }),
        listResearchSources({ conversationKey }),
        listWorkingMemories({ conversationKey }),
      ]);
      const activeTask = tasks.items.find((task) => task.status === "active") ?? null;
      const reflections = activeTask
        ? await listReflections(activeTask.arkivEntityKey)
        : { items: [] };

      return NextResponse.json({
        conversation,
        messages,
        activeTask,
        tasks,
        memories,
        sources,
        reflections,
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

export async function DELETE(
  _request: Request,
  context: RouteContext<"/api/conversations/[conversationKey]">,
) {
  return withSession(async () => {
    try {
      const { conversationKey } = await context.params;
      const conversation = await getConversation(conversationKey);

      if (!conversation) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
      }

      await ensureUserWriterReady();
      await deleteConversation(conversationKey);

      return NextResponse.json({ ok: true, conversationKey });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 503 },
      );
    }
  });
}
