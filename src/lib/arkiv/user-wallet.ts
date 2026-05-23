import { createWalletClient, http } from "@arkiv-network/sdk";
import { keccak256, parseEther, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { getEnv } from "@/lib/agent/config";
import { getArkivChain } from "@/lib/arkiv/chain";
import { getLatestBlockStatus, getPublicArkivClient } from "@/lib/arkiv/client";
import { getCurrentUserAddress } from "@/lib/auth/user-context";

// Each connected wallet (the user's IDENTITY wallet) gets its own server-managed
// AGENT wallet: a signing key derived deterministically from a server master seed
// + the user's address. It is stateless (no key storage) and gives every user a
// distinct on-chain creator. The USER funds this agent wallet once (a single
// transfer from their identity wallet); after that the server signs every Arkiv
// write with it, so there are no further wallet popups.

// The agent wallet must hold at least this much gas before it can write.
// Kept below the suggested top-up so a single funding transfer clears the gate.
const MIN_AGENT_BALANCE = parseEther("0.0001");
// Amount we suggest the user transfers when funding.
const SUGGESTED_TOP_UP = parseEther("0.0004");

function getMasterSeed() {
  const env = getEnv();
  const seed = env.WRITER_MASTER_SEED || env.TRUSTED_WRITER_PRIVATE_KEY;
  if (!seed) {
    throw new Error(
      "Missing WRITER_MASTER_SEED (or TRUSTED_WRITER_PRIVATE_KEY) to derive per-user agent keys.",
    );
  }
  return seed;
}

function deriveUserPrivateKey(userAddress: string): `0x${string}` {
  // Domain-separated keccak256 → 32 bytes → a valid secp256k1 private key.
  return keccak256(toHex(`arkiv-writer:v1:${getMasterSeed()}:${userAddress.toLowerCase()}`));
}

export function getUserWriterAccount(userAddress: string = getCurrentUserAddress()) {
  return privateKeyToAccount(deriveUserPrivateKey(userAddress));
}

export function getCurrentUserWriterAddress(userAddress: string = getCurrentUserAddress()) {
  return getUserWriterAccount(userAddress).address;
}

export function getUserWalletClient(userAddress: string = getCurrentUserAddress()) {
  return createWalletClient({
    account: getUserWriterAccount(userAddress),
    chain: getArkivChain(),
    transport: http(getEnv().ARKIV_RPC_URL, { timeout: 30_000 }),
  });
}

// Status of a user's agent wallet, including everything the frontend needs to let
// the user fund it from their connected wallet.
export async function getAgentWalletStatus(userAddress: string = getCurrentUserAddress()) {
  const address = getCurrentUserWriterAddress(userAddress);
  const balance = await getPublicArkivClient().getBalance({ address });
  const chain = getArkivChain();

  return {
    address,
    balanceWei: balance.toString(),
    minBalanceWei: MIN_AGENT_BALANCE.toString(),
    suggestedTopUpWei: SUGGESTED_TOP_UP.toString(),
    funded: balance >= MIN_AGENT_BALANCE,
    chain: {
      id: chain.id,
      name: chain.name,
      nativeCurrency: chain.nativeCurrency,
      rpcUrl: getEnv().ARKIV_RPC_URL,
      explorerUrl: chain.blockExplorers?.default?.url ?? "",
    },
  };
}

// Call before any user write: verifies the chain is live, the agent wallet is
// funded, and that it has no stuck pending transaction.
export async function ensureUserWriterReady(userAddress: string = getCurrentUserAddress()) {
  const latestBlock = await getLatestBlockStatus();
  if (latestBlock.ageSeconds > 300) {
    throw new Error(
      `Arkiv chain is stale. Latest block ${latestBlock.blockNumber.toString()} is ${latestBlock.ageSeconds} seconds old, so transactions cannot be mined right now.`,
    );
  }

  const writerAddress = getCurrentUserWriterAddress(userAddress);
  const publicClient = getPublicArkivClient();
  const balance = await publicClient.getBalance({ address: writerAddress });

  if (balance < MIN_AGENT_BALANCE) {
    throw new Error(
      `Your agent wallet ${writerAddress} needs gas before it can save anything. Fund it from your connected wallet and try again.`,
    );
  }

  const [latestNonce, pendingNonce] = await Promise.all([
    publicClient.getTransactionCount({ address: writerAddress, blockTag: "latest" }),
    publicClient.getTransactionCount({ address: writerAddress, blockTag: "pending" }),
  ]);

  if (pendingNonce - latestNonce > 0) {
    throw new Error(
      `Your agent wallet ${writerAddress} has a stuck pending transaction. Wait for it to clear before submitting more writes.`,
    );
  }
}
