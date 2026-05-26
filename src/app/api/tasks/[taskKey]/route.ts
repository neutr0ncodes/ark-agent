import { NextResponse } from "next/server";
import { getOrCreateProfile, listTasks } from "@/lib/arkiv/queries";
import { updateTask } from "@/lib/arkiv/writes";
import { ensureUserWriterReady } from "@/lib/arkiv/user-wallet";
import { withSession } from "@/lib/auth/with-session";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/tasks/[taskKey]">,
) {
  return withSession(async () => {
    try {
      const { taskKey } = await context.params;
      const body = await request.json();
      const tasks = await listTasks();
      const task = tasks.items.find((item) => item.arkivEntityKey === taskKey);

      if (!task) {
        return NextResponse.json({ error: "Task not found" }, { status: 404 });
      }

      await ensureUserWriterReady();
      const profile = await getOrCreateProfile();
      const updated = await updateTask({
        entityKey: taskKey,
        profileKey: profile.arkivEntityKey,
        conversationKey: task.conversationKey,
        ownerProfileKey: task.ownerProfileKey,
        parentTaskKey: task.parentTaskKey,
        title: body.title ?? task.title,
        description: body.description ?? task.description,
        scopeType: "user",
        status: body.status ?? task.status,
      });

      return NextResponse.json(updated);
    } catch (error) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : String(error),
        },
        { status: 500 },
      );
    }
  });
}
