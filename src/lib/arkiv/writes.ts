import type { Entity } from "@arkiv-network/sdk";
import { jsonToPayload } from "@arkiv-network/sdk";
import { getEnv } from "@/lib/agent/config";
import {
  getPublicArkivClient,
  getRecommendedWriterTxParams,
  withArkivRetry,
} from "@/lib/arkiv/client";
import { getUserWalletClient } from "@/lib/arkiv/user-wallet";
import { getCurrentUserAddress } from "@/lib/auth/user-context";
import { ENTITY_TTLS, ENTITY_TYPES } from "@/lib/arkiv/entities";
import type {
  Conversation,
  LongTermMemory,
  Profile,
  Reflection,
  ResearchSource,
  Task,
  ToolCall,
  WorkingMemory,
} from "@/lib/arkiv/types";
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

type Attribute = { key: string; value: string | number };

function now() {
  return Date.now();
}

function scopedAttributes(entityType: string, attributes: Attribute[]) {
  const env = getEnv();
  return [
    { key: env.PROJECT_ATTRIBUTE.key, value: env.PROJECT_ATTRIBUTE.value },
    { key: "entityType", value: entityType },
    { key: "userAddress", value: getCurrentUserAddress() },
    ...attributes,
  ];
}

function createPayload(data: Record<string, unknown>) {
  return jsonToPayload(data);
}

async function readEntityByKey<T>(
  entityKey: string,
  parser: (entity: Entity) => T,
) {
  const result = await withArkivRetry(() =>
    getPublicArkivClient()
      .buildQuery()
      .where([{ type: "eq", key: "$key", value: entityKey }])
      .withPayload(true)
      .withMetadata(true)
      .withAttributes(true)
      .fetch(),
  );

  const entity = result.entities[0];
  if (!entity) {
    throw new Error(`Entity ${entityKey} not found after write.`);
  }

  return parser(entity);
}

export async function createProfile(input: { displayName: string; bio: string }) {
  const timestamp = now();
  const result = await getUserWalletClient().createEntity(
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.profile,
      payload: createPayload(input),
      attributes: scopedAttributes(ENTITY_TYPES.profile, [
        { key: "createdAt", value: timestamp },
        { key: "updatedAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.entityKey, parseProfileEntity) as Promise<Profile>;
}

export async function createConversation(input: {
  profileKey: string;
  title: string;
  status?: Conversation["status"];
}) {
  const timestamp = now();
  const result = await getUserWalletClient().createEntity(
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.conversation,
      payload: createPayload({ title: input.title }),
      attributes: scopedAttributes(ENTITY_TYPES.conversation, [
        { key: "profileKey", value: input.profileKey },
        { key: "status", value: input.status ?? "active" },
        { key: "createdAt", value: timestamp },
        { key: "updatedAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.entityKey, parseConversationEntity) as Promise<Conversation>;
}

export async function updateConversation(input: {
  entityKey: string;
  profileKey: string;
  title: string;
  status: Conversation["status"];
  createdAt: number;
}) {
  const timestamp = now();
  await getUserWalletClient().updateEntity(
    {
      entityKey: input.entityKey as `0x${string}`,
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.conversation,
      payload: createPayload({ title: input.title }),
      attributes: scopedAttributes(ENTITY_TYPES.conversation, [
        { key: "profileKey", value: input.profileKey },
        { key: "status", value: input.status },
        { key: "createdAt", value: input.createdAt },
        { key: "updatedAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(input.entityKey, parseConversationEntity) as Promise<Conversation>;
}

export async function deleteConversation(entityKey: string) {
  await getUserWalletClient().deleteEntity(
    { entityKey: entityKey as `0x${string}` },
    await getRecommendedWriterTxParams(),
  );

  return { entityKey };
}

export async function createMessage(input: {
  conversationKey: string;
  authorKey: string;
  role: "user" | "assistant" | "system" | "tool";
  sequence: number;
  content: string;
}) {
  const timestamp = now();
  const result = await getUserWalletClient().createEntity(
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.message,
      payload: createPayload({ content: input.content }),
      attributes: scopedAttributes(ENTITY_TYPES.message, [
        { key: "conversationKey", value: input.conversationKey },
        { key: "authorKey", value: input.authorKey },
        { key: "role", value: input.role },
        { key: "sequence", value: input.sequence },
        { key: "createdAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.entityKey, parseMessageEntity);
}

export async function createTask(input: {
  profileKey: string;
  conversationKey: string;
  ownerProfileKey: string;
  parentTaskKey?: string;
  title: string;
  description: string;
  scopeType?: "user";
  status?: Task["status"];
}) {
  const timestamp = now();
  const result = await getUserWalletClient().createEntity(
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.task,
      payload: createPayload({ title: input.title, description: input.description }),
      attributes: scopedAttributes(ENTITY_TYPES.task, [
        { key: "profileKey", value: input.profileKey },
        { key: "conversationKey", value: input.conversationKey },
        { key: "ownerProfileKey", value: input.ownerProfileKey },
        { key: "parentTaskKey", value: input.parentTaskKey ?? "" },
        { key: "scopeType", value: input.scopeType ?? "user" },
        { key: "status", value: input.status ?? "active" },
        { key: "createdAt", value: timestamp },
        { key: "updatedAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.entityKey, parseTaskEntity) as Promise<Task>;
}

export async function updateTask(input: {
  entityKey: string;
  profileKey: string;
  conversationKey: string;
  ownerProfileKey: string;
  parentTaskKey?: string;
  title: string;
  description: string;
  scopeType: "user";
  status: Task["status"];
}) {
  const timestamp = now();
  await getUserWalletClient().updateEntity(
    {
      entityKey: input.entityKey as `0x${string}`,
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.task,
      payload: createPayload({ title: input.title, description: input.description }),
      attributes: scopedAttributes(ENTITY_TYPES.task, [
        { key: "profileKey", value: input.profileKey },
        { key: "conversationKey", value: input.conversationKey },
        { key: "ownerProfileKey", value: input.ownerProfileKey },
        { key: "parentTaskKey", value: input.parentTaskKey ?? "" },
        { key: "scopeType", value: input.scopeType },
        { key: "status", value: input.status },
        { key: "createdAt", value: timestamp },
        { key: "updatedAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(input.entityKey, parseTaskEntity) as Promise<Task>;
}

export async function saveLongTermMemory(input: {
  profileKey: string;
  taskKey?: string;
  conversationKey?: string;
  sourceMessageKey?: string;
  kind: LongTermMemory["kind"];
  scopeType: LongTermMemory["scopeType"];
  status?: LongTermMemory["status"];
  importance: number;
  lastAccessedAt?: number;
  content: string;
  sourceUrl?: string;
}) {
  const timestamp = now();
  const result = await getUserWalletClient().createEntity(
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.longTermMemory,
      payload: createPayload({
        content: input.content,
        sourceUrl: input.sourceUrl ?? "",
      }),
      attributes: scopedAttributes(ENTITY_TYPES.longTermMemory, [
        { key: "profileKey", value: input.profileKey },
        { key: "taskKey", value: input.taskKey ?? "" },
        { key: "conversationKey", value: input.conversationKey ?? "" },
        { key: "sourceMessageKey", value: input.sourceMessageKey ?? "" },
        { key: "kind", value: input.kind },
        { key: "scopeType", value: input.scopeType },
        { key: "status", value: input.status ?? "active" },
        { key: "importance", value: input.importance },
        { key: "lastAccessedAt", value: input.lastAccessedAt ?? timestamp },
        { key: "createdAt", value: timestamp },
        { key: "updatedAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.entityKey, parseLongTermMemoryEntity) as Promise<LongTermMemory>;
}

export async function saveResearchSources(
  input: Array<{
    profileKey: string;
    taskKey?: string;
    conversationKey?: string;
    messageKey?: string;
    longTermMemoryKey?: string;
    distilledNotes: string;
    sourceUrl: string;
  }>,
) {
  const wallet = getUserWalletClient();
  const timestamp = now();
  const result = await wallet.mutateEntities(
    {
      creates: input.map((item) => ({
        contentType: "application/json",
        expiresIn: ENTITY_TTLS.researchSource,
        payload: createPayload({
          distilledNotes: item.distilledNotes,
          sourceUrl: item.sourceUrl,
        }),
        attributes: scopedAttributes(ENTITY_TYPES.researchSource, [
          { key: "profileKey", value: item.profileKey },
          { key: "taskKey", value: item.taskKey ?? "" },
          { key: "conversationKey", value: item.conversationKey ?? "" },
          { key: "messageKey", value: item.messageKey ?? "" },
          { key: "longTermMemoryKey", value: item.longTermMemoryKey ?? "" },
          { key: "createdAt", value: timestamp },
        ]),
      })),
    },
    await getRecommendedWriterTxParams(),
  );

  return Promise.all(
    result.createdEntities.map((entityKey) =>
      readEntityByKey(entityKey, parseResearchSourceEntity),
    ),
  ) as Promise<ResearchSource[]>;
}

export async function updateWorkingMemory(input: {
  profileKey: string;
  taskKey?: string;
  conversationKey?: string;
  kind: WorkingMemory["kind"];
  status?: WorkingMemory["status"];
  importance: number;
  content: string;
  supersedeEntityKey?: string;
}) {
  const wallet = getUserWalletClient();
  const timestamp = now();
  const creates = [
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.workingMemory,
      payload: createPayload({ content: input.content }),
      attributes: scopedAttributes(ENTITY_TYPES.workingMemory, [
        { key: "profileKey", value: input.profileKey },
        { key: "taskKey", value: input.taskKey ?? "" },
        { key: "conversationKey", value: input.conversationKey ?? "" },
        { key: "kind", value: input.kind },
        { key: "status", value: input.status ?? "active" },
        { key: "importance", value: input.importance },
        { key: "lastAccessedAt", value: timestamp },
        { key: "createdAt", value: timestamp },
        { key: "updatedAt", value: timestamp },
      ]),
    },
  ];

  const updates =
    input.supersedeEntityKey !== undefined
      ? [
          {
            entityKey: input.supersedeEntityKey as `0x${string}`,
            contentType: "application/json",
            expiresIn: ENTITY_TTLS.workingMemory,
            payload: createPayload({ content: input.content }),
            attributes: scopedAttributes(ENTITY_TYPES.workingMemory, [
              { key: "profileKey", value: input.profileKey },
              { key: "taskKey", value: input.taskKey ?? "" },
              { key: "conversationKey", value: input.conversationKey ?? "" },
              { key: "kind", value: input.kind },
              { key: "status", value: "superseded" },
              { key: "importance", value: input.importance },
              { key: "lastAccessedAt", value: timestamp },
              { key: "createdAt", value: timestamp },
              { key: "updatedAt", value: timestamp },
            ]),
          },
        ]
      : undefined;

  const result = await wallet.mutateEntities(
    {
      creates,
      updates,
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.createdEntities[0], parseWorkingMemoryEntity) as Promise<WorkingMemory>;
}

export async function saveReflection(input: {
  profileKey: string;
  taskKey?: string;
  kind: Reflection["kind"];
  importance: number;
  content: string;
}) {
  const timestamp = now();
  const result = await getUserWalletClient().createEntity(
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.reflection,
      payload: createPayload({ content: input.content }),
      attributes: scopedAttributes(ENTITY_TYPES.reflection, [
        { key: "profileKey", value: input.profileKey },
        { key: "taskKey", value: input.taskKey ?? "" },
        { key: "kind", value: input.kind },
        { key: "importance", value: input.importance },
        { key: "createdAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.entityKey, parseReflectionEntity) as Promise<Reflection>;
}

export async function logToolCall(input: {
  profileKey: string;
  taskKey?: string;
  conversationKey?: string;
  messageKey?: string;
  toolName: string;
  status: ToolCall["status"];
  durationMs: number;
  input: string;
  output: string;
  sourceUrl?: string;
}) {
  const timestamp = now();
  const result = await getUserWalletClient().createEntity(
    {
      contentType: "application/json",
      expiresIn: ENTITY_TTLS.toolCall,
      payload: createPayload({
        input: input.input,
        output: input.output,
        sourceUrl: input.sourceUrl ?? "",
      }),
      attributes: scopedAttributes(ENTITY_TYPES.toolCall, [
        { key: "profileKey", value: input.profileKey },
        { key: "taskKey", value: input.taskKey ?? "" },
        { key: "conversationKey", value: input.conversationKey ?? "" },
        { key: "messageKey", value: input.messageKey ?? "" },
        { key: "toolName", value: input.toolName },
        { key: "status", value: input.status },
        { key: "durationMs", value: input.durationMs },
        { key: "createdAt", value: timestamp },
      ]),
    },
    await getRecommendedWriterTxParams(),
  );

  return readEntityByKey(result.entityKey, parseToolCallEntity) as Promise<ToolCall>;
}
