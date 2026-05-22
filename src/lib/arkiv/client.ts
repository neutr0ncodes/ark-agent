import {
  createPublicClient,
  createWalletClient,
  http,
} from "@arkiv-network/sdk";
import { isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { assertRequiredEnv, getEnv } from "@/lib/agent/config";
import { getArkivChain } from "@/lib/arkiv/chain";

let publicClientSingleton:
  | ReturnType<typeof createPublicClient>
  | null = null;
let walletClientSingleton:
  | ReturnType<typeof createWalletClient>
  | null = null;

// The Arkiv node intermittently aborts otherwise-valid queries under load with
// "context cancelled" (JSON-RPC -32000). It's transient, so retry with backoff.
// viem wraps the RPC error, so we inspect the message + details and walk the
// cause chain to reliably detect it.
export function isTransientArkivError(error: unknown): boolean {
  const text =
    error instanceof Error
      ? `${error.message} ${(error as { details?: string }).details ?? ""}`
      : String(error);

  if (
    /context cancelled|context canceled|timeout|timed out|fetch failed|ECONNRESET|terminated|503/i.test(
      text,
    )
  ) {
    return true;
  }

  const cause = (error as { cause?: unknown })?.cause;
  return cause && cause !== error ? isTransientArkivError(cause) : false;
}

export async function withArkivRetry<T>(operation: () => Promise<T>, attempts = 6): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientArkivError(error) || attempt === attempts - 1) {
        throw error;
      }
      // Capped exponential backoff with jitter.
      const backoff = Math.min(1500, 200 * 2 ** attempt) + Math.floor(Math.random() * 150);
      await new Promise((resolve) => setTimeout(resolve, backoff));
    }
  }

  throw lastError;
}

function normalizePrivateKey(value: string) {
  const normalized = value.trim();
  return normalized.startsWith("0x") ? normalized : `0x${normalized}`;
}

function assertPrivateKeyFormat(value: string) {
  const normalized = normalizePrivateKey(value);

  if (!/^0x[a-fA-F0-9]{64}$/.test(normalized)) {
    throw new Error(
      "Invalid TRUSTED_WRITER_PRIVATE_KEY. Expected a 32-byte hex private key like 0xabc123... with 64 hex characters after 0x.",
    );
  }

  return normalized as `0x${string}`;
}

export function getPublicArkivClient() {
  if (!publicClientSingleton) {
    const env = getEnv();

    publicClientSingleton = createPublicClient({
      chain: getArkivChain(),
      transport: http(env.ARKIV_RPC_URL, { timeout: 30_000 }),
    });
  }

  return publicClientSingleton;
}

export function getWalletArkivClient() {
  if (!walletClientSingleton) {
    const env = assertRequiredEnv();
    walletClientSingleton = createWalletClient({
      account: privateKeyToAccount(assertPrivateKeyFormat(env.TRUSTED_WRITER_PRIVATE_KEY)),
      chain: getArkivChain(),
      transport: http(env.ARKIV_RPC_URL),
    });
  }

  return walletClientSingleton;
}

export function getCreatorWalletAddress() {
  const address = assertRequiredEnv().CREATOR_WALLET_ADDRESS;

  if (!isAddress(address)) {
    throw new Error(
      "Invalid CREATOR_WALLET_ADDRESS. Expected a checksummed or lowercase 0x wallet address.",
    );
  }

  return address as `0x${string}`;
}

export async function getWriterQueueStatus() {
  const client = getPublicArkivClient();
  const address = getCreatorWalletAddress();
  const [latestNonce, pendingNonce, balance] = await Promise.all([
    client.getTransactionCount({ address, blockTag: "latest" }),
    client.getTransactionCount({ address, blockTag: "pending" }),
    client.getBalance({ address, blockTag: "latest" }),
  ]);

  return {
    address,
    latestNonce: Number(latestNonce),
    pendingNonce: Number(pendingNonce),
    pendingCount: Number(pendingNonce - latestNonce),
    balance,
  };
}

export async function getLatestBlockStatus() {
  const client = getPublicArkivClient();
  const block = await client.getBlock({ blockTag: "latest" });
  const timestampMs = Number(block.timestamp) * 1000;

  return {
    blockNumber: block.number,
    timestampMs,
    ageSeconds: Math.max(0, Math.floor((Date.now() - timestampMs) / 1000)),
  };
}

export async function assertWriterQueueHealthy() {
  const [status, latestBlock] = await Promise.all([
    getWriterQueueStatus(),
    getLatestBlockStatus(),
  ]);

  if (latestBlock.ageSeconds > 300) {
    throw new Error(
      `Arkiv chain is stale. Latest block ${latestBlock.blockNumber.toString()} is ${latestBlock.ageSeconds} seconds old, so writer transactions cannot be mined right now.`,
    );
  }

  if (status.pendingCount > 0) {
    throw new Error(
      `Trusted writer wallet has ${status.pendingCount} pending transaction(s). Clear or replace the stuck nonce queue for ${status.address} before submitting more Arkiv writes.`,
    );
  }

  return status;
}

async function rpcHex(method: string, params: unknown[] = []) {
  const env = getEnv();
  const response = await fetch(env.ARKIV_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params,
    }),
  });

  const json = (await response.json()) as { result?: string; error?: { message?: string } };
  if (json.error) {
    throw new Error(json.error.message ?? `RPC error for ${method}`);
  }

  if (!json.result) {
    throw new Error(`RPC method ${method} did not return a result`);
  }

  return BigInt(json.result);
}

export async function getRecommendedWriterTxParams() {
  const [gasPrice, maxPriorityFeePerGas] = await Promise.all([
    rpcHex("eth_gasPrice"),
    rpcHex("eth_maxPriorityFeePerGas").catch(() => BigInt(1_000_000)),
  ]);

  return {
    maxPriorityFeePerGas,
    maxFeePerGas: gasPrice * BigInt(2) + maxPriorityFeePerGas,
  };
}
