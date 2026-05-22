import type { Entity } from "@arkiv-network/sdk";
import { getEnv } from "@/lib/agent/config";

export function getAttributeValue(
  entity: Entity,
  key: string,
): string | number | undefined {
  return entity.attributes.find((attribute) => attribute.key === key)?.value;
}

export function stringAttribute(entity: Entity, key: string) {
  const value = getAttributeValue(entity, key);
  return typeof value === "string" ? value : value === undefined ? "" : String(value);
}

export function numberAttribute(entity: Entity, key: string) {
  const value = getAttributeValue(entity, key);

  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string" && value.length > 0) {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }

  return 0;
}

export function toBaseRecord(entity: Entity) {
  const env = getEnv();

  return {
    arkivEntityKey: entity.key,
    entityType: stringAttribute(entity, "entityType"),
    projectAttribute: stringAttribute(entity, env.PROJECT_ATTRIBUTE.key),
    creator: entity.creator ?? null,
    owner: entity.owner ?? null,
    createdAtBlock: entity.createdAtBlock?.toString() ?? null,
    lastModifiedAtBlock: entity.lastModifiedAtBlock?.toString() ?? null,
    expiresAtBlock: entity.expiresAtBlock?.toString() ?? null,
  };
}
