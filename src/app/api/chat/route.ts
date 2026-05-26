import { ensureUserWriterReady } from "@/lib/arkiv/user-wallet";
import { runResearchTurn } from "@/lib/agent/run";
import { getSessionAddress } from "@/lib/auth/session";
import { runWithUser } from "@/lib/auth/user-context";

export const runtime = "nodejs";

function sse(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

const sseHeaders = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
} as const;

export async function POST(request: Request) {
  const userAddress = await getSessionAddress();
  if (!userAddress) {
    return new Response(sse("error", { message: "Wallet not connected." }), {
      status: 401,
      headers: sseHeaders,
    });
  }

  try {
    await ensureUserWriterReady(userAddress);
  } catch (error) {
    return new Response(
      sse("error", {
        message: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 503,
        headers: sseHeaders,
      },
    );
  }

  const body = await request.json();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        await runWithUser(userAddress, () =>
          runResearchTurn(
            {
              conversationKey: body.conversationKey,
              taskKey: body.taskKey,
              message: body.message,
            },
            {
              onToken(token) {
                controller.enqueue(encoder.encode(sse("token", { token })));
              },
              onDone(payload) {
                controller.enqueue(encoder.encode(sse("done", payload)));
              },
            },
          ),
        );
        controller.close();
      } catch (error) {
        controller.enqueue(
          encoder.encode(
            sse("error", {
              message: error instanceof Error ? error.message : String(error),
            }),
          ),
        );
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: sseHeaders });
}
