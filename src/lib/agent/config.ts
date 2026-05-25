import path from "node:path";
import { z } from "zod";
import {
  DEPLOYMENT_REFERENCE,
  PROJECT_ATTRIBUTE_DEFAULT_VALUE,
  PROJECT_ATTRIBUTE_KEY,
} from "@/lib/arkiv/entities";

const envSchema = z.object({
  OPENAI_API_KEY: z.string().min(1).optional().default(""),
  OPENAI_MODEL: z.string().min(1).optional().default(""),
  TAVILY_API_KEY: z.string().min(1).optional().default(""),
  ARKIV_RPC_URL: z.string().url().optional().default("https://braga.hoodi.arkiv.network/rpc"),
  ARKIV_CHAIN: z.string().min(1).optional().default("braga"),
  TRUSTED_WRITER_PRIVATE_KEY: z.string().min(1).optional().default(""),
  CREATOR_WALLET_ADDRESS: z.string().min(1).optional().default(""),
  // Master seed used to deterministically derive a unique, server-managed signing
  // key per connected wallet. Defaults to the treasury key if unset.
  WRITER_MASTER_SEED: z.string().optional().default(""),
  PROJECT_ATTRIBUTE_KEY: z.string().min(1).optional().default(PROJECT_ATTRIBUTE_KEY),
  PROJECT_ATTRIBUTE_VALUE: z
    .string()
    .min(1)
    .optional()
    .default(PROJECT_ATTRIBUTE_DEFAULT_VALUE),
  ARKIV_DEPLOY_TX_HASH: z
    .string()
    .min(1)
    .optional()
    .default(DEPLOYMENT_REFERENCE.deployTxHash),
  ARKIV_RELATION_UPDATE_TX_HASH: z
    .string()
    .min(1)
    .optional()
    .default(DEPLOYMENT_REFERENCE.relationUpdateTxHash),
  DEEPAGENT_STATE_DIR: z.string().min(1).optional().default(".deepagents/state"),
  DEEPAGENT_STORE_DIR: z.string().min(1).optional().default(".deepagents/store"),
  LANGSMITH_API_KEY: z.string().optional(),
  LANGSMITH_PROJECT: z.string().optional().default("research-agent"),
  LANGCHAIN_TRACING_V2: z.string().optional().default("true"),
});

const requiredKeys = [
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "TAVILY_API_KEY",
  "ARKIV_RPC_URL",
  "TRUSTED_WRITER_PRIVATE_KEY",
  "CREATOR_WALLET_ADDRESS",
  "PROJECT_ATTRIBUTE_VALUE",
] as const;

type RequiredKey = (typeof requiredKeys)[number];

export type AppEnv = ReturnType<typeof getEnv>;

let cachedEnv: ReturnType<typeof buildEnv> | null = null;

function normalizeModel(model: string) {
  return model.includes(":") ? model : `openai:${model}`;
}

function normalizeSecret(value: string) {
  const trimmed = value.trim();

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }

  return trimmed;
}

function buildEnv() {
  const parsed = envSchema.parse(process.env);

  return {
    ...parsed,
    OPENAI_MODEL: normalizeModel(parsed.OPENAI_MODEL),
    TRUSTED_WRITER_PRIVATE_KEY: normalizeSecret(parsed.TRUSTED_WRITER_PRIVATE_KEY),
    CREATOR_WALLET_ADDRESS: normalizeSecret(parsed.CREATOR_WALLET_ADDRESS),
    WRITER_MASTER_SEED: normalizeSecret(parsed.WRITER_MASTER_SEED),
    DEEPAGENT_STATE_DIR: path.resolve(process.cwd(), parsed.DEEPAGENT_STATE_DIR),
    DEEPAGENT_STORE_DIR: path.resolve(process.cwd(), parsed.DEEPAGENT_STORE_DIR),
    PROJECT_ATTRIBUTE: {
      key: parsed.PROJECT_ATTRIBUTE_KEY,
      value: parsed.PROJECT_ATTRIBUTE_VALUE,
    },
  };
}

export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = buildEnv();
  }

  return cachedEnv;
}

export function getMissingRequiredEnv(env = getEnv()) {
  return requiredKeys.filter((key) => !env[key as RequiredKey]);
}

export function assertRequiredEnv() {
  const env = getEnv();
  const missing = getMissingRequiredEnv(env);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return env;
}
