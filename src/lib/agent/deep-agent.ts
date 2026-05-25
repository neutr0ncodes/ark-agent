import { ChatOpenAI } from "@langchain/openai";
import { assertRequiredEnv } from "@/lib/agent/config";
import type { AgentRunContext } from "@/lib/agent/tools";

function resolveOpenAIModelName(model: string) {
  return model.startsWith("openai:") ? model.slice("openai:".length) : model;
}

export async function createResearchAgent(runtime: AgentRunContext) {
  void runtime;
  const env = assertRequiredEnv();

  return new ChatOpenAI({
    apiKey: env.OPENAI_API_KEY,
    model: resolveOpenAIModelName(env.OPENAI_MODEL),
  });
}
