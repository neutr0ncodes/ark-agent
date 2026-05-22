export const PROJECT_ATTRIBUTE_KEY = "PROJECT_ATTRIBUTE";
export const PROJECT_ATTRIBUTE_DEFAULT_VALUE = "research_agent_solo_hx7k2";

const days = (value: number) => value * 24 * 60 * 60;

export const ENTITY_TYPES = {
  profile: "profile",
  conversation: "conversation",
  message: "message",
  task: "task",
  longTermMemory: "longTermMemory",
  researchSource: "researchSource",
  workingMemory: "workingMemory",
  reflection: "reflection",
  toolCall: "toolCall",
} as const;

export const DEPLOYMENT_REFERENCE = {
  deployTxHash:
    "0x205665df6d665f2fbbf285d36aabdd3f3fc07a399913d1af3c4617839c18370c",
  relationUpdateTxHash:
    "0x81447d0504c577d78b9653abf7bbbd2b2f19329966eb6e2825364e9ddd7a5407",
} as const;

export const ENTITY_TTLS = {
  profile: days(365),
  conversation: days(90),
  message: days(90),
  task: days(365),
  longTermMemory: days(365),
  researchSource: days(90),
  workingMemory: days(90),
  reflection: days(90),
  toolCall: days(90),
} as const;

export const TRUSTED_ENTITY_TYPES = new Set<string>([
  ENTITY_TYPES.longTermMemory,
  ENTITY_TYPES.researchSource,
  ENTITY_TYPES.workingMemory,
  ENTITY_TYPES.reflection,
  ENTITY_TYPES.toolCall,
]);
