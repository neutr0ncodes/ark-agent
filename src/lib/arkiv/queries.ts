import type { Entity } from "@arkiv-network/sdk";
import { getEnv } from "@/lib/agent/config";
import { getPublicArkivClient, withArkivRetry } from "@/lib/arkiv/client";
import { getCurrentUserWriterAddress } from "@/lib/arkiv/user-wallet";
import { ENTITY_TYPES } from "@/lib/arkiv/entities";
import {
  parseConversationEntity,
  parseLongTermMemoryEntity,
  parseMessageEntity,
  parseProfileEntity,
  parseReflectionEntity,
  parseResearchSourceEntity,
  parseTaskEntity,
  parseToolCallEntity,
  parseWorkingMemoryEntity,
} from "@/lib/arkiv/validation";
import type {
  Conversation,
  LongTermMemory,
  Message,
  Profile,
  Reflection,
  ResearchSource,
  Task,
  ToolCall,
  WorkingMemory,
} from "@/lib/arkiv/types";
import { createProfile } from "@/lib/arkiv/writes";

type Predicate = {
  type: "eq";
  key: string;
  value: string | number;
};

type PaginationResult<T> = {
  items: T[];
  cursor: string | null;
  hasNextPage: boolean;
};

function eq(key: string, value: string | number): Predicate {
  return { type: "eq", key, value };
}


function basePredicates(entityType: string) {
  // Per-user isolation comes from `createdBy(getCurrentUserWriterAddress())` below,
  // since each user signs with a unique agent key. No `userAddress` filter needed.
  return [eq("entityType", entityType)];
}

async function fetchPage(
  entityType: string,
  parseEntity: (entity: Entity) => unknown,
  options?: {
    filters?: Predicate[];
    limit?: number;
    cursor?: string | null;
    orderBy?: {
      name: string;
      type: "string" | "number";
      order: "asc" | "desc";
    };
  },
) {
  const client = getPublicArkivClient();
  const builder = client
    .buildQuery()
    .where([...(options?.filters ?? []), ...basePredicates(entityType)])
    .withPayload(true)
    .withMetadata(true)
    .withAttributes(true);

  builder.createdBy(getCurrentUserWriterAddress());

  if (options?.limit) {
    builder.limit(options.limit);
  }

  if (options?.cursor) {
    builder.cursor(options.cursor);
  }

  const result = await withArkivRetry(() => builder.fetch());

  const env = getEnv();
  const projectEntities = result.entities.filter((entity) =>
    entity.attributes.some(
      (a) => a.key === env.PROJECT_ATTRIBUTE.key && a.value === env.PROJECT_ATTRIBUTE.value,
    ),
  );

  const items = projectEntities.map((entity) => parseEntity(entity));

  return {
    items: sortItems(items, options?.orderBy),
    cursor: result.cursor ?? null,
    hasNextPage: result.hasNextPage(),
  };
}

// Sort on the client instead of via the node's `orderBy`. Server-side ordering on
// numeric attributes was triggering "context cancelled" query failures on the Arkiv
// node, so we fetch unordered and sort the page here (same approach as the bookmark
// manager queries).
function sortItems(
  items: unknown[],
  orderBy?: { name: string; type: "string" | "number"; order: "asc" | "desc" },
) {
  if (!orderBy) {
    return items;
  }

  const direction = orderBy.order === "asc" ? 1 : -1;

  return [...items].sort((left, right) => {
    const leftValue = (left as Record<string, unknown>)[orderBy.name];
    const rightValue = (right as Record<string, unknown>)[orderBy.name];

    if (orderBy.type === "number") {
      return (Number(leftValue ?? 0) - Number(rightValue ?? 0)) * direction;
    }

    return String(leftValue ?? "").localeCompare(String(rightValue ?? "")) * direction;
  });
}

export async function getOrCreateProfile() {
  const existing = await fetchPage(ENTITY_TYPES.profile, parseProfileEntity, {
    limit: 1,
    orderBy: { name: "createdAt", type: "number", order: "desc" },
  });

  if (existing.items.length > 0) {
    return existing.items[0] as Profile;
  }

  return createProfile({
    displayName: "Solo Research Operator",
    bio: "Local single-user research profile.",
  });
}

export async function listConversations(cursor?: string | null) {
  return fetchPage(ENTITY_TYPES.conversation, parseConversationEntity, {
    cursor,
    limit: 20,
    orderBy: { name: "updatedAt", type: "number", order: "desc" },
  }) as Promise<PaginationResult<Conversation>>;
}

export async function getConversation(conversationKey: string) {
  const result = await fetchPage(ENTITY_TYPES.conversation, parseConversationEntity, {
    limit: 1,
    filters: [eq("$key", conversationKey)],
  });

  return (result.items[0] as Conversation | undefined) ?? null;
}

export async function listMessages(conversationKey: string, cursor?: string | null) {
  return fetchPage(ENTITY_TYPES.message, parseMessageEntity, {
    cursor,
    limit: 100,
    filters: [eq("conversationKey", conversationKey)],
    orderBy: { name: "sequence", type: "number", order: "asc" },
  }) as Promise<PaginationResult<Message>>;
}

export async function listTasks(options?: { conversationKey?: string; cursor?: string | null }) {
  const filters = options?.conversationKey ? [eq("conversationKey", options.conversationKey)] : [];

  return fetchPage(ENTITY_TYPES.task, parseTaskEntity, {
    cursor: options?.cursor,
    limit: 50,
    filters,
    orderBy: { name: "updatedAt", type: "number", order: "desc" },
  }) as Promise<PaginationResult<Task>>;
}

type MemoryFilters = {
  kind?: string;
  scopeType?: string;
  conversationKey?: string;
  taskKey?: string;
  profileKey?: string;
  cursor?: string | null;
};

function rankMemories(items: LongTermMemory[], filters?: MemoryFilters) {
  return [...items].sort((left, right) => {
    const scopeLeft = filters?.scopeType && left.scopeType === filters.scopeType ? 1 : 0;
    const scopeRight = filters?.scopeType && right.scopeType === filters.scopeType ? 1 : 0;
    if (scopeLeft !== scopeRight) return scopeRight - scopeLeft;

    const kindLeft = filters?.kind && left.kind === filters.kind ? 1 : 0;
    const kindRight = filters?.kind && right.kind === filters.kind ? 1 : 0;
    if (kindLeft !== kindRight) return kindRight - kindLeft;

    if (left.importance !== right.importance) return right.importance - left.importance;
    if (left.lastAccessedAt !== right.lastAccessedAt) return right.lastAccessedAt - left.lastAccessedAt;
    return right.createdAt - left.createdAt;
  });
}

export async function listLongTermMemories(filters?: MemoryFilters) {
  const predicates = [
    filters?.profileKey ? eq("profileKey", filters.profileKey) : null,
    filters?.conversationKey ? eq("conversationKey", filters.conversationKey) : null,
    filters?.taskKey ? eq("taskKey", filters.taskKey) : null,
  ].filter(Boolean) as Predicate[];

  const result = (await fetchPage(ENTITY_TYPES.longTermMemory, parseLongTermMemoryEntity, {
    cursor: filters?.cursor,
    limit: 50,
    filters: predicates,
    orderBy: { name: "createdAt", type: "number", order: "desc" },
  })) as PaginationResult<LongTermMemory>;

  const filtered = result.items.filter((memory) => {
    if (filters?.kind && memory.kind !== filters.kind) return false;
    if (filters?.scopeType && memory.scopeType !== filters.scopeType) return false;
    return true;
  });

  return { ...result, items: rankMemories(filtered, filters) };
}

export async function listWorkingMemories(options?: { taskKey?: string; conversationKey?: string }) {
  const filters = [
    options?.taskKey ? eq("taskKey", options.taskKey) : null,
    options?.conversationKey ? eq("conversationKey", options.conversationKey) : null,
  ].filter(Boolean) as Predicate[];

  return fetchPage(ENTITY_TYPES.workingMemory, parseWorkingMemoryEntity, {
    limit: 50,
    filters,
    orderBy: { name: "updatedAt", type: "number", order: "desc" },
  }) as Promise<PaginationResult<WorkingMemory>>;
}

export async function listResearchSources(filters?: {
  conversationKey?: string;
  taskKey?: string;
  longTermMemoryKey?: string;
  cursor?: string | null;
}) {
  const predicates = [
    filters?.conversationKey ? eq("conversationKey", filters.conversationKey) : null,
    filters?.taskKey ? eq("taskKey", filters.taskKey) : null,
    filters?.longTermMemoryKey ? eq("longTermMemoryKey", filters.longTermMemoryKey) : null,
  ].filter(Boolean) as Predicate[];

  return fetchPage(ENTITY_TYPES.researchSource, parseResearchSourceEntity, {
    cursor: filters?.cursor,
    limit: 50,
    filters: predicates,
    orderBy: { name: "createdAt", type: "number", order: "desc" },
  }) as Promise<PaginationResult<ResearchSource>>;
}

export async function listReflections(taskKey?: string) {
  return fetchPage(ENTITY_TYPES.reflection, parseReflectionEntity, {
    limit: 50,
    filters: taskKey ? [eq("taskKey", taskKey)] : [],
    orderBy: { name: "createdAt", type: "number", order: "desc" },
  }) as Promise<PaginationResult<Reflection>>;
}

export async function listToolCalls(options?: { conversationKey?: string; taskKey?: string }) {
  const filters = [
    options?.conversationKey ? eq("conversationKey", options.conversationKey) : null,
    options?.taskKey ? eq("taskKey", options.taskKey) : null,
  ].filter(Boolean) as Predicate[];

  return fetchPage(ENTITY_TYPES.toolCall, parseToolCallEntity, {
    limit: 100,
    filters,
    orderBy: { name: "createdAt", type: "number", order: "desc" },
  }) as Promise<PaginationResult<ToolCall>>;
}
