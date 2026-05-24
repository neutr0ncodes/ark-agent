import { cookies } from "next/headers";
import { getAddress, isAddress } from "viem";

const SESSION_COOKIE = "arkiv_user";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

// Returns the connected wallet address (checksummed) from the session cookie, or
// null if there is no valid session. The address is only ever read server-side —
// clients cannot pass an arbitrary address per request.
export async function getSessionAddress(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(SESSION_COOKIE)?.value;
  if (!value || !isAddress(value)) {
    return null;
  }
  return getAddress(value);
}

export async function setSessionAddress(address: string): Promise<string> {
  if (!isAddress(address)) {
    throw new Error("Invalid wallet address.");
  }
  const checksummed = getAddress(address);
  const store = await cookies();
  store.set(SESSION_COOKIE, checksummed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
  return checksummed;
}

export async function clearSessionAddress(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
