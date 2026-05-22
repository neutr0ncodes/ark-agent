import { z } from "zod";

export const conversationStatusSchema = z.enum(["active", "archived"]);
export const messageRoleSchema = z.enum(["user", "assistant", "system", "tool"]);
export const taskScopeTypeSchema = z.enum(["user"]);
export const taskStatusSchema = z.enum(["active", "completed", "blocked", "archived"]);
export const longTermMemoryKindSchema = z.enum([
  "summary",
  "fact",
  "preference",
  "instruction",
  "decision",
]);
export const longTermMemoryScopeTypeSchema = z.enum(["user"]);
export const longTermMemoryStatusSchema = z.enum(["active", "archived"]);
export const workingMemoryKindSchema = z.enum([
  "plan",
  "context",
  "constraint",
  "decision",
  "scratch",
]);
export const workingMemoryStatusSchema = z.enum(["active", "superseded", "archived"]);
export const reflectionKindSchema = z.enum(["insight", "critique", "improvement"]);
export const toolCallStatusSchema = z.enum(["success", "error"]);
export const importanceSchema = z.number().min(0).max(100);

const baseRecordSchema = z.object({
  arkivEntityKey: z.string(),
  entityType: z.string(),
  creator: z.string().nullable(),
  owner: z.string().nullable(),
  createdAtBlock: z.string().nullable(),
  lastModifiedAtBlock: z.string().nullable(),
  expiresAtBlock: z.string().nullable(),
});

export const profilePayloadSchema = z.object({
  displayName: z.string().min(1),
  bio: z.string().default(""),
});

export const profileSchema = baseRecordSchema.extend({
  entityType: z.literal("profile"),
  projectAttribute: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  displayName: z.string(),
  bio: z.string(),
});

export const conversationPayloadSchema = z.object({
  title: z.string().min(1),
});

export const conversationSchema = baseRecordSchema.extend({
  entityType: z.literal("conversation"),
  projectAttribute: z.string(),
  profileKey: z.string(),
  status: conversationStatusSchema,
  createdAt: z.number(),
  updatedAt: z.number(),
  title: z.string(),
});

export const messagePayloadSchema = z.object({
  content: z.string().min(1),
});

export const messageSchema = baseRecordSchema.extend({
  entityType: z.literal("message"),
  projectAttribute: z.string(),
  conversationKey: z.string(),
  authorKey: z.string(),
  role: messageRoleSchema,
  sequence: z.number(),
  createdAt: z.number(),
  content: z.string(),
});

export const taskPayloadSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(""),
});

export const taskSchema = baseRecordSchema.extend({
  entityType: z.literal("task"),
  projectAttribute: z.string(),
  profileKey: z.string(),
  conversationKey: z.string(),
  ownerProfileKey: z.string(),
  parentTaskKey: z.string().default(""),
  scopeType: taskScopeTypeSchema,
  status: taskStatusSchema,
  createdAt: z.number(),
  updatedAt: z.number(),
  title: z.string(),
  description: z.string(),
});

export const longTermMemoryPayloadSchema = z.object({
  content: z.string().min(1),
  sourceUrl: z.string().default(""),
});

export const longTermMemorySchema = baseRecordSchema.extend({
  entityType: z.literal("longTermMemory"),
  projectAttribute: z.string(),
  profileKey: z.string(),
  taskKey: z.string().default(""),
  conversationKey: z.string().default(""),
  sourceMessageKey: z.string().default(""),
  kind: longTermMemoryKindSchema,
  scopeType: longTermMemoryScopeTypeSchema,
  status: longTermMemoryStatusSchema,
  importance: importanceSchema,
  lastAccessedAt: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
  content: z.string(),
  sourceUrl: z.string(),
});

export const researchSourcePayloadSchema = z.object({
  distilledNotes: z.string().min(1),
  sourceUrl: z.string().min(1),
});

export const researchSourceSchema = baseRecordSchema.extend({
  entityType: z.literal("researchSource"),
  projectAttribute: z.string(),
  profileKey: z.string(),
  taskKey: z.string().default(""),
  conversationKey: z.string().default(""),
  messageKey: z.string().default(""),
  longTermMemoryKey: z.string().default(""),
  createdAt: z.number(),
  distilledNotes: z.string(),
  sourceUrl: z.string(),
});

export const workingMemoryPayloadSchema = z.object({
  content: z.string().min(1),
});

export const workingMemorySchema = baseRecordSchema.extend({
  entityType: z.literal("workingMemory"),
  projectAttribute: z.string(),
  profileKey: z.string(),
  taskKey: z.string().default(""),
  conversationKey: z.string().default(""),
  kind: workingMemoryKindSchema,
  status: workingMemoryStatusSchema,
  importance: importanceSchema,
  lastAccessedAt: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
  content: z.string(),
});

export const reflectionPayloadSchema = z.object({
  content: z.string().min(1),
});

export const reflectionSchema = baseRecordSchema.extend({
  entityType: z.literal("reflection"),
  projectAttribute: z.string(),
  profileKey: z.string(),
  taskKey: z.string().default(""),
  kind: reflectionKindSchema,
  importance: importanceSchema,
  createdAt: z.number(),
  content: z.string(),
});

export const toolCallPayloadSchema = z.object({
  input: z.string().default(""),
  output: z.string().default(""),
  sourceUrl: z.string().default(""),
});

export const toolCallSchema = baseRecordSchema.extend({
  entityType: z.literal("toolCall"),
  projectAttribute: z.string(),
  profileKey: z.string(),
  taskKey: z.string().default(""),
  conversationKey: z.string().default(""),
  messageKey: z.string().default(""),
  toolName: z.string().min(1),
  status: toolCallStatusSchema,
  durationMs: z.number(),
  createdAt: z.number(),
  input: z.string(),
  output: z.string(),
  sourceUrl: z.string(),
});

export type Profile = z.infer<typeof profileSchema>;
export type Conversation = z.infer<typeof conversationSchema>;
export type Message = z.infer<typeof messageSchema>;
export type Task = z.infer<typeof taskSchema>;
export type LongTermMemory = z.infer<typeof longTermMemorySchema>;
export type ResearchSource = z.infer<typeof researchSourceSchema>;
export type WorkingMemory = z.infer<typeof workingMemorySchema>;
export type Reflection = z.infer<typeof reflectionSchema>;
export type ToolCall = z.infer<typeof toolCallSchema>;

export type MemorySearchResult = {
  items: LongTermMemory[];
  warning?: string;
};
