import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { TavilySearch } from "@langchain/tavily";
import {
  getConversation,
  getOrCreateProfile,
  listLongTermMemories,
  listMessages,
  listTasks,
} from "@/lib/arkiv/queries";
import {
  createConversation,
  createMessage,
  createTask,
  logToolCall,
  saveLongTermMemory,
  saveReflection,
  saveResearchSources,
  updateConversation,
  updateWorkingMemory,
} from "@/lib/arkiv/writes";
import { createResearchAgent } from "@/lib/agent/deep-agent";
import { assertRequiredEnv } from "@/lib/agent/config";

type RunParams = {
  conversationKey?: string;
  taskKey?: string;
  message: string;
};

// Turn the opening user message into a short, human-readable thread title so the
// sidebar shows context instead of a generic "New research thread" label.
function deriveConversationTitle(message: string) {
  const normalized = message.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "New research thread";
  }
  return normalized.length > 60 ? `${normalized.slice(0, 57)}...` : normalized;
}

export async function ensureConversation(input?: { conversationKey?: string }) {
  if (input?.conversationKey) {
    const existing = await getConversation(input.conversationKey);
    if (existing) {
      return existing;
    }
  }

  const profile = await getOrCreateProfile();
  return createConversation({
    profileKey: profile.arkivEntityKey,
    title: "New research thread",
  });
}

export async function ensureTask(input: { conversationKey: string; taskKey?: string }) {
  const tasks = await listTasks({ conversationKey: input.conversationKey });
  const activeTask =
    tasks.items.find((task) => task.arkivEntityKey === input.taskKey) ??
    tasks.items.find((task) => task.status === "active");

  if (activeTask) {
    return activeTask;
  }

  const profile = await getOrCreateProfile();
  return createTask({
    profileKey: profile.arkivEntityKey,
    conversationKey: input.conversationKey,
    ownerProfileKey: profile.arkivEntityKey,
    title: "Research scope",
    description: "Initial research task for this thread.",
    scopeType: "user",
    status: "active",
  });
}

export async function runResearchTurn(
  params: RunParams,
  handlers: {
    onToken: (token: string) => void;
    onDone?: (payload: {
      conversationKey: string;
      taskKey: string;
      assistantMessage: string;
      memoryWarnings: string[];
      usedSources: Array<{ url: string; title: string; snippet: string }>;
    }) => void;
  },
) {
  const profile = await getOrCreateProfile();
  const conversation = await ensureConversation({ conversationKey: params.conversationKey });
  const task = await ensureTask({
    conversationKey: conversation.arkivEntityKey,
    taskKey: params.taskKey,
  });
  const existingMessages = await listMessages(conversation.arkivEntityKey);
  const userMessage = await createMessage({
    conversationKey: conversation.arkivEntityKey,
    authorKey: profile.arkivEntityKey,
    role: "user",
    sequence: existingMessages.items.length + 1,
    content: params.message,
  });

  // First turn: title the thread after the opening question.
  if (existingMessages.items.length === 0) {
    try {
      await updateConversation({
        entityKey: conversation.arkivEntityKey,
        profileKey: conversation.profileKey,
        status: conversation.status,
        createdAt: conversation.createdAt,
        title: deriveConversationTitle(params.message),
      });
    } catch (error) {
      // Non-fatal: keep the turn going even if the rename write fails.
      console.error("Failed to set conversation title", error);
    }
  }

  const longTermMemories = await listLongTermMemories({
    conversationKey: conversation.arkivEntityKey,
    taskKey: task.arkivEntityKey,
    profileKey: profile.arkivEntityKey,
  });

  const promptPreamble =
    longTermMemories.items.length > 0
      ? `Relevant durable memories:\n${longTermMemories.items
          .slice(0, 8)
          .map((item) => `- [${item.kind}] ${item.content}`)
          .join("\n")}`
      : "No relevant memories found.";

  const runtime = {
    profileKey: profile.arkivEntityKey,
    conversationKey: conversation.arkivEntityKey,
    userMessageKey: userMessage.arkivEntityKey,
    taskKey: task.arkivEntityKey,
    memoryWarnings: [] as string[],
    usedSources: [] as Array<{ url: string; title: string; snippet: string }>,
    persistedSources: [] as Array<{ url: string; title: string; snippet: string }>,
  };

  const model = await createResearchAgent(runtime);
  const transcript = existingMessages.items
    .filter((message) => message.role === "user" || message.role === "assistant")
    .map((message) =>
      message.role === "user"
        ? new HumanMessage(message.content)
        : new AIMessage(message.content),
    );

  const env = assertRequiredEnv();
  const tavily = new TavilySearch({
    tavilyApiKey: env.TAVILY_API_KEY,
    maxResults: 5,
    includeAnswer: true,
    includeRawContent: "markdown",
    searchDepth: "advanced",
  });

  let searchResults:
    | {
        answer: string;
        results: Array<{ url: string; title: string; content?: string }>;
      }
    | undefined;

  const searchStartedAt = Date.now();

  try {
    const result = await tavily.invoke({
      query: params.message,
      searchDepth: "advanced",
      topic: "general",
    });

    searchResults = {
      answer: result.answer ?? "",
      results: ((result.results ?? []) as Array<{
        url: string;
        title: string;
        content?: string;
      }>).slice(0, 5),
    };

    runtime.usedSources.push(
      ...searchResults.results.map((item) => ({
        url: item.url,
        title: item.title,
        snippet: item.content ?? "",
      })),
    );

    await logToolCall({
      profileKey: profile.arkivEntityKey,
      taskKey: task.arkivEntityKey,
      conversationKey: conversation.arkivEntityKey,
      messageKey: userMessage.arkivEntityKey,
      toolName: "web_search",
      status: "success",
      durationMs: Date.now() - searchStartedAt,
      input: JSON.stringify({ query: params.message }),
      output: JSON.stringify(searchResults),
      sourceUrl: searchResults.results[0]?.url,
    });
  } catch (error) {
    runtime.memoryWarnings.push(
      `Web search failed: ${error instanceof Error ? error.message : String(error)}`,
    );

    try {
      await logToolCall({
        profileKey: profile.arkivEntityKey,
        taskKey: task.arkivEntityKey,
        conversationKey: conversation.arkivEntityKey,
        messageKey: userMessage.arkivEntityKey,
        toolName: "web_search",
        status: "error",
        durationMs: Date.now() - searchStartedAt,
        input: JSON.stringify({ query: params.message }),
        output: error instanceof Error ? error.message : String(error),
      });
    } catch {
      // Best effort only.
    }
  }

  const searchContext =
    searchResults && searchResults.results.length > 0
      ? [
          searchResults.answer ? `Search summary: ${searchResults.answer}` : "",
          "Web sources:",
          ...searchResults.results.map(
            (item, index) =>
              `${index + 1}. ${item.title}\nURL: ${item.url}\nNotes: ${item.content ?? ""}`,
          ),
        ]
          .filter(Boolean)
          .join("\n\n")
      : "No web search results were available.";

  const systemPrompt = [
    "You are a single-user research agent operating inside a Next.js app.",
    "Answer clearly and cite source URLs inline when you rely on web results.",
    "Use the provided web results and durable memory as your evidence base.",
    "If search failed or no sources are available, say so plainly instead of fabricating citations.",
    `Durable memory context:\n${promptPreamble}`,
    `Search context:\n${searchContext}`,
  ].join("\n\n");

  const run = await model.stream([
    new SystemMessage(systemPrompt),
    ...transcript,
    new HumanMessage(params.message),
  ]);

  let assistantMessage = "";

  for await (const chunk of run) {
    const token = typeof chunk.text === "string" ? chunk.text : "";
    if (!token) continue;
    assistantMessage += token;
    handlers.onToken(token);
  }

  const savedAssistantMessage = await createMessage({
    conversationKey: conversation.arkivEntityKey,
    authorKey: profile.arkivEntityKey,
    role: "assistant",
    sequence: existingMessages.items.length + 2,
    content: assistantMessage,
  });

  const normalizedAssistantSummary = assistantMessage.replace(/\s+/g, " ").trim();
  const summarySnippet =
    normalizedAssistantSummary.length > 900
      ? `${normalizedAssistantSummary.slice(0, 897)}...`
      : normalizedAssistantSummary;
  const sourceCount = runtime.usedSources.length;
  const primarySourceUrl = runtime.usedSources[0]?.url;

  if (runtime.usedSources.length > 0 && runtime.persistedSources.length === 0) {
    try {
      await saveResearchSources(
        runtime.usedSources.map((source) => ({
          profileKey: profile.arkivEntityKey,
          taskKey: task.arkivEntityKey,
          conversationKey: conversation.arkivEntityKey,
          messageKey: savedAssistantMessage.arkivEntityKey,
          distilledNotes: source.snippet || source.title,
          sourceUrl: source.url,
        })),
      );
    } catch (error) {
      runtime.memoryWarnings.push(
        `Research source persistence failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  try {
    await updateWorkingMemory({
      profileKey: profile.arkivEntityKey,
      taskKey: task.arkivEntityKey,
      conversationKey: conversation.arkivEntityKey,
      kind: "context",
      status: "active",
      importance: Math.min(100, 55 + sourceCount * 5),
      content: `Current research focus: ${params.message}\n\nLatest answer summary: ${summarySnippet}`,
    });
  } catch (error) {
    runtime.memoryWarnings.push(
      `Working memory persistence failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  try {
    await saveLongTermMemory({
      profileKey: profile.arkivEntityKey,
      taskKey: task.arkivEntityKey,
      conversationKey: conversation.arkivEntityKey,
      sourceMessageKey: savedAssistantMessage.arkivEntityKey,
      kind: "summary",
      scopeType: "user",
      status: "active",
      importance: Math.min(100, 60 + sourceCount * 8),
      lastAccessedAt: Date.now(),
      content: `Research takeaway for "${params.message}": ${summarySnippet}`,
      sourceUrl: primarySourceUrl,
    });
  } catch (error) {
    runtime.memoryWarnings.push(
      `Long-term memory persistence failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  try {
    await saveReflection({
      profileKey: profile.arkivEntityKey,
      taskKey: task.arkivEntityKey,
      kind: sourceCount > 0 ? "insight" : "improvement",
      importance: sourceCount > 0 ? 58 : 42,
      content:
        sourceCount > 0
          ? `Captured ${sourceCount} source-backed finding(s) for "${params.message}" and stored a durable summary for future turns.`
          : `Completed a turn for "${params.message}" without usable source citations. Follow-up search refinement may improve future results.`,
    });
  } catch (error) {
    runtime.memoryWarnings.push(
      `Reflection persistence failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  handlers.onDone?.({
    conversationKey: conversation.arkivEntityKey,
    taskKey: task.arkivEntityKey,
    assistantMessage,
    memoryWarnings: runtime.memoryWarnings,
    usedSources: runtime.usedSources,
  });
}
