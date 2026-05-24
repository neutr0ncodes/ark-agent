import { NextResponse } from "next/server";
import { getSessionAddress } from "@/lib/auth/session";
import { runWithUser } from "@/lib/auth/user-context";

// Wraps an API route handler so it only runs for a connected wallet, with the
// user's address bound into the request-scoped context for all Arkiv access.
export async function withSession(
  handler: (userAddress: string) => Promise<Response>,
): Promise<Response> {
  const userAddress = await getSessionAddress();
  if (!userAddress) {
    return NextResponse.json({ error: "Wallet not connected." }, { status: 401 });
  }
  return runWithUser(userAddress, () => handler(userAddress));
}
