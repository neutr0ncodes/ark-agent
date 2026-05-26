"use client";

import type {
  Conversation,
  LongTermMemory,
  Message,
  Reflection,
  ResearchSource,
  Task,
  WorkingMemory,
} from "@/lib/arkiv/types";

async function parseJsonOrThrow(response: Response) {
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export type AgentWalletStatus = {
  address: string;
  balanceWei: string;
  minBalanceWei: string;
  suggestedTopUpWei: string;
  funded: boolean;
  chain: {
    id: number;
    name: string;
    nativeCurrency: { name: string; symbol: string; decimals: number };
    rpcUrl: string;
    explorerUrl: string;
  };
};

export async function fetchAgentWallet() {
  const response = await fetch("/api/agent-wallet", { cache: "no-store" });
  return parseJsonOrThrow(response) as Promise<AgentWalletStatus>;
}

export async function fetchSession() {
  const response = await fetch("/api/session", { cache: "no-store" });
  return parseJsonOrThrow(response) as Promise<{ address: string | null }>;
}

export async function connectSession(address: string) {
  const response = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  });
  return parseJsonOrThrow(response) as Promise<{ address: string }>;
}

export async function disconnectSession() {
  const response = await fetch("/api/session", { method: "DELETE" });
  return parseJsonOrThrow(response) as Promise<{ ok: boolean }>;
}

export async function fetchHealth() {
  const response = await fetch("/api/health", { cache: "no-store" });
  return parseJsonOrThrow(response);
}

export async function fetchConversations() {
  const response = await fetch("/api/conversations", { cache: "no-store" });
  return parseJsonOrThrow(response) as Promise<{
    items: Conversation[];
    hasNextPage: boolean;
    cursor: string | null;
  }>;
}

export async function fetchConversationDetail(conversationKey: string) {
  const response = await fetch(`/api/conversations/${conversationKey}`, {
    cache: "no-store",
  });
  return parseJsonOrThrow(response) as Promise<{
    conversation: Conversation;
    messages: { items: Message[] };
    activeTask: Task | null;
    tasks: { items: Task[] };
    memories: { items: LongTermMemory[] };
    sources: { items: ResearchSource[] };
    reflections: { items: Reflection[] };
    workingMemories: { items: WorkingMemory[] };
  }>;
}

export async function fetchTasks(conversationKey?: string) {
  const response = await fetch(
    conversationKey ? `/api/tasks?conversationKey=${conversationKey}` : "/api/tasks",
    {
      cache: "no-store",
    },
  );
  return parseJsonOrThrow(response) as Promise<{
    items: Task[];
    workingMemories: { items: WorkingMemory[] };
  }>;
}

export async function fetchMemories(conversationKey?: string, taskKey?: string) {
  const params = new URLSearchParams();
  if (conversationKey) params.set("conversationKey", conversationKey);
  if (taskKey) params.set("taskKey", taskKey);
  const response = await fetch(`/api/memories?${params.toString()}`, { cache: "no-store" });
  return parseJsonOrThrow(response) as Promise<{ items: LongTermMemory[] }>;
}

export async function fetchSources(conversationKey?: string, taskKey?: string) {
  const params = new URLSearchParams();
  if (conversationKey) params.set("conversationKey", conversationKey);
  if (taskKey) params.set("taskKey", taskKey);
  const response = await fetch(`/api/sources?${params.toString()}`, { cache: "no-store" });
  return parseJsonOrThrow(response) as Promise<{ items: ResearchSource[] }>;
}

export async function createConversationRequest(title?: string) {
  const response = await fetch("/api/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  return parseJsonOrThrow(response) as Promise<Conversation>;
}

export async function deleteConversationRequest(conversationKey: string) {
  const response = await fetch(`/api/conversations/${conversationKey}`, {
    method: "DELETE",
  });
  return parseJsonOrThrow(response) as Promise<{ ok: boolean; conversationKey: string }>;
}

export async function patchTask(
  taskKey: string,
  payload: Partial<Pick<Task, "title" | "description" | "status">>,
) {
  const response = await fetch(`/api/tasks/${taskKey}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(response) as Promise<Task>;
}

export async function streamChat(
  payload: {
    conversationKey?: string | null;
    taskKey?: string | null;
    message: string;
  },
  handlers: {
    onToken: (token: string) => void;
    onDone: (data: {
      conversationKey: string;
      taskKey: string;
      assistantMessage: string;
      memoryWarnings: string[];
      usedSources: Array<{ url: string; title: string; snippet: string }>;
    }) => void;
    onError: (message: string) => void;
  },
) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Streaming response unavailable.");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent = "message";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const lines = chunk.split("\n");
      let data = "";

      for (const line of lines) {
        if (line.startsWith("event: ")) currentEvent = line.slice(7);
        if (line.startsWith("data: ")) data += line.slice(6);
      }

      if (!data) continue;
      const parsed = JSON.parse(data);

      if (currentEvent === "token") handlers.onToken(parsed.token);
      if (currentEvent === "done") handlers.onDone(parsed);
      if (currentEvent === "error") handlers.onError(parsed.message);
    }
  }
}
