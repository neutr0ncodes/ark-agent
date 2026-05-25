import { TavilySearch } from "@langchain/tavily";
import { tool } from "langchain";
import { z } from "zod";
import { assertRequiredEnv } from "@/lib/agent/config";
import {
  listLongTermMemories,
  listWorkingMemories,
} from "@/lib/arkiv/queries";
import {
  createTask,
  logToolCall,
  saveLongTermMemory,
  saveReflection,
  saveResearchSources,
  updateWorkingMemory,
} from "@/lib/arkiv/writes";

export type SearchSource = {
  url: string;
  title: string;
  snippet: string;
};

export type AgentRunContext = {
  profileKey: string;
  conversationKey: string;
  userMessageKey: string;
  taskKey: string;
  memoryWarnings: string[];
  usedSources: SearchSource[];
  persistedSources: SearchSource[];
};

async function withToolLog<T>(
  runtime: AgentRunContext,
  toolName: string,
  input: unknown,
  action: () => Promise<T>,
  sourceUrl?: string,
) {
  const startedAt = Date.now();

  try {
    const output = await action();
    await logToolCall({
      profileKey: runtime.profileKey,
      taskKey: runtime.taskKey,
      conversationKey: runtime.conversationKey,
      messageKey: runtime.userMessageKey,
      toolName,
      status: "success",
      durationMs: Date.now() - startedAt,
      input: JSON.stringify(input),
      output: JSON.stringify(output),
      sourceUrl,
    });
    return output;
  } catch (error) {
    try {
      await logToolCall({
        profileKey: runtime.profileKey,
        taskKey: runtime.taskKey,
        conversationKey: runtime.conversationKey,
        messageKey: runtime.userMessageKey,
        toolName,
        status: "error",
        durationMs: Date.now() - startedAt,
        input: JSON.stringify(input),
        output: error instanceof Error ? error.message : String(error),
        sourceUrl,
      });
    } catch (loggingError) {
      runtime.memoryWarnings.push(
        `Tool log failed for ${toolName}: ${
          loggingError instanceof Error ? loggingError.message : String(loggingError)
        }`,
      );
    }

    throw error;
  }
}

export function createResearchTools(runtime: AgentRunContext) {
  const env = assertRequiredEnv();
  const tavily = new TavilySearch({
    tavilyApiKey: env.TAVILY_API_KEY,
    maxResults: 5,
    includeAnswer: true,
    includeRawContent: "markdown",
    searchDepth: "advanced",
  });

  return [
    tool(
      async (input) =>
        withToolLog(runtime, "web_search", input, async () => {
          const result = await tavily.invoke(input);
          const sources = ((result.results ?? []) as Array<{
            url: string;
            title: string;
            content?: string;
          }>).map((item) => ({
            url: item.url,
            title: item.title,
            snippet: item.content ?? "",
          }));
          runtime.usedSources.push(...sources);
          return {
            query: input.query,
            answer: result.answer ?? "",
            results: sources,
          };
        }),
      {
        name: "web_search",
        description:
          "Search the web with Tavily. Always use this before making factual claims that need citations.",
        schema: z.object({
          query: z.string().min(1),
          includeDomains: z.array(z.string()).optional(),
          excludeDomains: z.array(z.string()).optional(),
          searchDepth: z.enum(["basic", "advanced"]).optional(),
          topic: z.enum(["general", "news", "finance"]).optional(),
        }),
      },
    ),
    tool(
      async (input) =>
        withToolLog(runtime, "save_memory", input, async () =>
          saveLongTermMemory({
            profileKey: runtime.profileKey,
            taskKey: runtime.taskKey,
            conversationKey: runtime.conversationKey,
            sourceMessageKey: runtime.userMessageKey,
            kind: input.kind,
            scopeType: input.scopeType,
            importance: input.importance,
            lastAccessedAt: input.lastAccessedAt,
            status: input.status,
            content: input.content,
            sourceUrl: input.sourceUrl,
          }),
        ),
      {
        name: "save_memory",
        description:
          "Persist a durable Arkiv long-term memory. Save distilled facts, decisions, preferences, or instructions only.",
        schema: z.object({
          kind: z.enum(["summary", "fact", "preference", "instruction", "decision"]),
          scopeType: z.enum(["user"]).default("user"),
          status: z.enum(["active", "archived"]).default("active"),
          importance: z.number().min(0).max(100),
          lastAccessedAt: z.number().optional(),
          content: z.string().min(1),
          sourceUrl: z.string().optional(),
        }),
      },
    ),
    tool(
      async (input) =>
        withToolLog(runtime, "search_memories", input, async () => {
          const result = await listLongTermMemories({
            profileKey: runtime.profileKey,
            conversationKey: input.conversationKey,
            taskKey: input.taskKey,
            kind: input.kind,
            scopeType: input.scopeType,
          });

          if (result.items.length === 0) {
            return { message: "no relevant memories found", items: [] };
          }

          return {
            items: result.items.slice(0, 10),
            hasNextPage: result.hasNextPage,
          };
        }),
      {
        name: "search_memories",
        description:
          "Search durable Arkiv long-term memories filtered by task, conversation, kind, and scope.",
        schema: z.object({
          kind: z
            .enum(["summary", "fact", "preference", "instruction", "decision"])
            .optional(),
          scopeType: z.enum(["user"]).optional(),
          conversationKey: z.string().optional(),
          taskKey: z.string().optional(),
        }),
      },
    ),
    tool(
      async (input) =>
        withToolLog(runtime, "create_task", input, async () =>
          createTask({
            profileKey: runtime.profileKey,
            conversationKey: runtime.conversationKey,
            ownerProfileKey: runtime.profileKey,
            parentTaskKey: input.parentTaskKey,
            scopeType: "user",
            status: input.status,
            title: input.title,
            description: input.description,
          }),
        ),
      {
        name: "create_task",
        description: "Create a scoped research task for the current conversation.",
        schema: z.object({
          title: z.string().min(1),
          description: z.string().default(""),
          parentTaskKey: z.string().optional(),
          status: z.enum(["active", "completed", "blocked", "archived"]).default("active"),
        }),
      },
    ),
    tool(
      async (input) =>
        withToolLog(runtime, "update_working_memory", input, async () => {
          const current = await listWorkingMemories({
            taskKey: runtime.taskKey,
            conversationKey: runtime.conversationKey,
          });
          const previous = current.items.find(
            (item) => item.kind === input.kind && item.status === "active",
          );
          return updateWorkingMemory({
            profileKey: runtime.profileKey,
            taskKey: runtime.taskKey,
            conversationKey: runtime.conversationKey,
            kind: input.kind,
            status: input.status,
            importance: input.importance,
            content: input.content,
            supersedeEntityKey: previous?.arkivEntityKey,
          });
        }),
      {
        name: "update_working_memory",
        description:
          "Create or supersede short-horizon working memory for the active task.",
        schema: z.object({
          kind: z.enum(["plan", "context", "constraint", "decision", "scratch"]),
          status: z.enum(["active", "superseded", "archived"]).default("active"),
          importance: z.number().min(0).max(100),
          content: z.string().min(1),
        }),
      },
    ),
    tool(
      async (input) =>
        withToolLog(runtime, "save_reflection", input, async () =>
          saveReflection({
            profileKey: runtime.profileKey,
            taskKey: runtime.taskKey,
            kind: input.kind,
            importance: input.importance,
            content: input.content,
          }),
        ),
      {
        name: "save_reflection",
        description:
          "Store an insight, critique, or improvement note derived from the current research turn.",
        schema: z.object({
          kind: z.enum(["insight", "critique", "improvement"]),
          importance: z.number().min(0).max(100),
          content: z.string().min(1),
        }),
      },
    ),
    tool(
      async (input) =>
        withToolLog(runtime, "save_research_sources", input, async () => {
          const saved = await saveResearchSources(
            input.sources.map((source) => ({
              profileKey: runtime.profileKey,
              taskKey: runtime.taskKey,
              conversationKey: runtime.conversationKey,
              messageKey: runtime.userMessageKey,
              longTermMemoryKey: source.longTermMemoryKey,
              distilledNotes: source.distilledNotes,
              sourceUrl: source.sourceUrl,
            })),
          );
          runtime.persistedSources.push(
            ...saved.map((item) => ({
              url: item.sourceUrl,
              title: item.sourceUrl,
              snippet: item.distilledNotes,
            })),
          );
          return saved;
        }),
      {
        name: "save_research_sources",
        description:
          "Persist distilled source notes and URLs for the current conversation and task.",
        schema: z.object({
          sources: z.array(
            z.object({
              distilledNotes: z.string().min(1),
              sourceUrl: z.string().url(),
              longTermMemoryKey: z.string().optional(),
            }),
          ),
        }),
      },
    ),
    tool(
      async (input) =>
        withToolLog(runtime, "log_tool_call", input, async () =>
          logToolCall({
            profileKey: runtime.profileKey,
            taskKey: runtime.taskKey,
            conversationKey: runtime.conversationKey,
            messageKey: runtime.userMessageKey,
            toolName: input.toolName,
            status: input.status,
            durationMs: input.durationMs,
            input: input.input,
            output: input.output,
            sourceUrl: input.sourceUrl,
          }),
        ),
      {
        name: "log_tool_call",
        description: "Persist an explicit tool call audit record in Arkiv.",
        schema: z.object({
          toolName: z.string().min(1),
          status: z.enum(["success", "error"]),
          durationMs: z.number().min(0),
          input: z.string().default(""),
          output: z.string().default(""),
          sourceUrl: z.string().optional(),
        }),
      },
    ),
  ];
}
