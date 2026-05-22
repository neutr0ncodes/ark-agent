import type { Entity } from "@arkiv-network/sdk";
import {
  conversationPayloadSchema,
  conversationSchema,
  longTermMemoryPayloadSchema,
  longTermMemorySchema,
  messagePayloadSchema,
  messageSchema,
  profilePayloadSchema,
  profileSchema,
  reflectionPayloadSchema,
  reflectionSchema,
  researchSourcePayloadSchema,
  researchSourceSchema,
  taskPayloadSchema,
  taskSchema,
  toolCallPayloadSchema,
  toolCallSchema,
  workingMemoryPayloadSchema,
  workingMemorySchema,
} from "@/lib/arkiv/types";
import { numberAttribute, stringAttribute, toBaseRecord } from "@/lib/arkiv/mappers";

function parsePayload<T>(entity: Entity, schema: { parse: (value: unknown) => T }) {
  return schema.parse(entity.toJson());
}

export function parseProfileEntity(entity: Entity) {
  const payload = parsePayload(entity, profilePayloadSchema);

  return profileSchema.parse({
    ...toBaseRecord(entity),
    entityType: "profile",
    createdAt: numberAttribute(entity, "createdAt"),
    updatedAt: numberAttribute(entity, "updatedAt"),
    displayName: payload.displayName,
    bio: payload.bio,
  });
}

export function parseConversationEntity(entity: Entity) {
  const payload = parsePayload(entity, conversationPayloadSchema);

  return conversationSchema.parse({
    ...toBaseRecord(entity),
    entityType: "conversation",
    profileKey: stringAttribute(entity, "profileKey"),
    status: stringAttribute(entity, "status"),
    createdAt: numberAttribute(entity, "createdAt"),
    updatedAt: numberAttribute(entity, "updatedAt"),
    title: payload.title,
  });
}

export function parseMessageEntity(entity: Entity) {
  const payload = parsePayload(entity, messagePayloadSchema);

  return messageSchema.parse({
    ...toBaseRecord(entity),
    entityType: "message",
    conversationKey: stringAttribute(entity, "conversationKey"),
    authorKey: stringAttribute(entity, "authorKey"),
    role: stringAttribute(entity, "role"),
    sequence: numberAttribute(entity, "sequence"),
    createdAt: numberAttribute(entity, "createdAt"),
    content: payload.content,
  });
}

export function parseTaskEntity(entity: Entity) {
  const payload = parsePayload(entity, taskPayloadSchema);

  return taskSchema.parse({
    ...toBaseRecord(entity),
    entityType: "task",
    profileKey: stringAttribute(entity, "profileKey"),
    conversationKey: stringAttribute(entity, "conversationKey"),
    ownerProfileKey: stringAttribute(entity, "ownerProfileKey"),
    parentTaskKey: stringAttribute(entity, "parentTaskKey"),
    scopeType: stringAttribute(entity, "scopeType"),
    status: stringAttribute(entity, "status"),
    createdAt: numberAttribute(entity, "createdAt"),
    updatedAt: numberAttribute(entity, "updatedAt"),
    title: payload.title,
    description: payload.description,
  });
}

export function parseLongTermMemoryEntity(entity: Entity) {
  const payload = parsePayload(entity, longTermMemoryPayloadSchema);

  return longTermMemorySchema.parse({
    ...toBaseRecord(entity),
    entityType: "longTermMemory",
    profileKey: stringAttribute(entity, "profileKey"),
    taskKey: stringAttribute(entity, "taskKey"),
    conversationKey: stringAttribute(entity, "conversationKey"),
    sourceMessageKey: stringAttribute(entity, "sourceMessageKey"),
    kind: stringAttribute(entity, "kind"),
    scopeType: stringAttribute(entity, "scopeType"),
    status: stringAttribute(entity, "status"),
    importance: numberAttribute(entity, "importance"),
    lastAccessedAt: numberAttribute(entity, "lastAccessedAt"),
    createdAt: numberAttribute(entity, "createdAt"),
    updatedAt: numberAttribute(entity, "updatedAt"),
    content: payload.content,
    sourceUrl: payload.sourceUrl,
  });
}

export function parseResearchSourceEntity(entity: Entity) {
  const payload = parsePayload(entity, researchSourcePayloadSchema);

  return researchSourceSchema.parse({
    ...toBaseRecord(entity),
    entityType: "researchSource",
    profileKey: stringAttribute(entity, "profileKey"),
    taskKey: stringAttribute(entity, "taskKey"),
    conversationKey: stringAttribute(entity, "conversationKey"),
    messageKey: stringAttribute(entity, "messageKey"),
    longTermMemoryKey: stringAttribute(entity, "longTermMemoryKey"),
    createdAt: numberAttribute(entity, "createdAt"),
    distilledNotes: payload.distilledNotes,
    sourceUrl: payload.sourceUrl,
  });
}

export function parseWorkingMemoryEntity(entity: Entity) {
  const payload = parsePayload(entity, workingMemoryPayloadSchema);

  return workingMemorySchema.parse({
    ...toBaseRecord(entity),
    entityType: "workingMemory",
    profileKey: stringAttribute(entity, "profileKey"),
    taskKey: stringAttribute(entity, "taskKey"),
    conversationKey: stringAttribute(entity, "conversationKey"),
    kind: stringAttribute(entity, "kind"),
    status: stringAttribute(entity, "status"),
    importance: numberAttribute(entity, "importance"),
    lastAccessedAt: numberAttribute(entity, "lastAccessedAt"),
    createdAt: numberAttribute(entity, "createdAt"),
    updatedAt: numberAttribute(entity, "updatedAt"),
    content: payload.content,
  });
}

export function parseReflectionEntity(entity: Entity) {
  const payload = parsePayload(entity, reflectionPayloadSchema);

  return reflectionSchema.parse({
    ...toBaseRecord(entity),
    entityType: "reflection",
    profileKey: stringAttribute(entity, "profileKey"),
    taskKey: stringAttribute(entity, "taskKey"),
    kind: stringAttribute(entity, "kind"),
    importance: numberAttribute(entity, "importance"),
    createdAt: numberAttribute(entity, "createdAt"),
    content: payload.content,
  });
}

export function parseToolCallEntity(entity: Entity) {
  const payload = parsePayload(entity, toolCallPayloadSchema);

  return toolCallSchema.parse({
    ...toBaseRecord(entity),
    entityType: "toolCall",
    profileKey: stringAttribute(entity, "profileKey"),
    taskKey: stringAttribute(entity, "taskKey"),
    conversationKey: stringAttribute(entity, "conversationKey"),
    messageKey: stringAttribute(entity, "messageKey"),
    toolName: stringAttribute(entity, "toolName"),
    status: stringAttribute(entity, "status"),
    durationMs: numberAttribute(entity, "durationMs"),
    createdAt: numberAttribute(entity, "createdAt"),
    input: payload.input,
    output: payload.output,
    sourceUrl: payload.sourceUrl,
  });
}
