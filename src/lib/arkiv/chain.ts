import { chainFromName } from "@arkiv-network/sdk";
import { getEnv } from "@/lib/agent/config";

export function getArkivChain() {
  const env = getEnv();

  if (env.ARKIV_CHAIN.toLowerCase() !== "braga") {
    throw new Error(`Unsupported Arkiv chain "${env.ARKIV_CHAIN}". This app currently supports braga only.`);
  }

  return chainFromName("braga");
}
